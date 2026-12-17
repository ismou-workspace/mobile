package net.ismou.pass.vault.icons

import net.ismou.pass.vault.api.PassApi
import net.ismou.pass.vault.match.SiteIconHost
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.ThreadFactory

/**
 * The sites' icons on this device, in the app's private files (`pass/icons/`): an `.icon` file per host that
 * has one, a `.none` marker per host that has none, and a switch file while the vault's "show sites' icons" is on.
 *
 * Fetched through [PassApi] (the device account's Pass session: the vault key is never needed), four at a time,
 * for public host names only ([SiteIconHost]). Kept as the server keeps them: a week when found, six hours when
 * the site has none, and two minutes (in memory) when the site wasn't reached. The setting being off clears them all.
 */
class SiteIconStore(
  private val directory: File,
  private val api: PassApi,
  private val clock: () -> Long = System::currentTimeMillis,
) {
  private val unreached = ConcurrentHashMap<String, Long>()

  /** The hosts being fetched in the background now. */
  private val inFlight = ConcurrentHashMap.newKeySet<String>()

  /** One pool for the whole store, four threads: the background fetches queue here, whatever asks for them. */
  private val background = Executors.newFixedThreadPool(
    PARALLEL,
    ThreadFactory { task -> Thread(task, "pass-site-icons").apply { isDaemon = true } },
  )

  private sealed interface State {
    class Found(val file: File) : State
    object Missing : State
    object Unknown : State
  }

  /** Whether the vault's setting keeps the icons: when false, nothing is fetched or kept. */
  val isAllowed: Boolean get() = switch().exists()

  /** The setting, as the vault read it: on keeps the icons, off clears every one of them. */
  @Synchronized
  fun setAllowed(allowed: Boolean) {
    if (!allowed) {
      clear()
      return
    }
    directory.mkdirs()
    switch().createNewFile()
  }

  /** The cached icon file of [host], or `null` when there is none (or it is out of date). */
  fun get(host: String): File? {
    if (!SiteIconHost.isSiteIconHost(host)) return null
    return (stateOf(host) as? State.Found)?.file
  }

  /** Fetches the icons of [hosts] that aren't cached (or are out of date), four at a time. Nothing while the setting is off. */
  fun prefetch(hosts: Collection<String>) {
    if (!isAllowed) return
    val now = clock()
    val wanted = hosts.distinct().filter { host ->
      SiteIconHost.isSiteIconHost(host) && stateOf(host) is State.Unknown && (unreached[host] ?: 0L) <= now
    }
    if (wanted.isEmpty()) return
    val pool = Executors.newFixedThreadPool(minOf(PARALLEL, wanted.size))
    try {
      wanted.map { host -> pool.submit { fetch(host) } }.forEach { it.get() }
    } finally {
      pool.shutdown()
    }
  }

  /**
   * Starts fetching the icons of [hosts] that aren't cached (or are out of date), in the background, four at a
   * time, and returns how many of [hosts] are still on their way. Never waits: ask again later for the files.
   * Nothing while the setting is off.
   */
  fun prefetchInBackground(hosts: Collection<String>): Int {
    if (!isAllowed) return 0
    val now = clock()
    for (host in hosts.distinct()) {
      if (!SiteIconHost.isSiteIconHost(host)) continue
      if (stateOf(host) !is State.Unknown || (unreached[host] ?: 0L) > now) continue
      if (inFlight.add(host)) {
        background.execute {
          try {
            fetch(host)
          } finally {
            inFlight.remove(host)
          }
        }
      }
    }
    return hosts.distinct().count { it in inFlight }
  }

  /** Deletes every icon, and the switch: signing out, or the setting turned off. */
  @Synchronized
  fun clear() {
    unreached.clear()
    directory.listFiles()?.forEach { it.delete() }
  }

  private fun fetch(host: String) {
    val reply = try {
      api.siteIcon(host)
    } catch (error: Exception) {
      // The class only: the reason can carry the session.
      unreached[host] = clock() + UNREACHED_TTL_MS
      return
    }
    unreached.remove(host)
    val icon = reply.body
    when {
      reply.status == 200 && icon.isNotEmpty() && icon.size <= ICON_MAX_BYTES -> {
        write(iconFile(host), icon)
        missingFile(host).delete()
      }
      reply.status == 200 || reply.status == 404 -> {
        iconFile(host).delete()
        write(missingFile(host), ByteArray(0))
      }
      else -> unreached[host] = clock() + UNREACHED_TTL_MS
    }
  }

  private fun stateOf(host: String): State {
    val now = clock()
    val icon = iconFile(host)
    if (icon.exists()) {
      return if (now - icon.lastModified() < FOUND_TTL_MS) State.Found(icon) else run { icon.delete(); State.Unknown }
    }
    val missing = missingFile(host)
    if (missing.exists()) {
      return if (now - missing.lastModified() < MISSING_TTL_MS) State.Missing else run { missing.delete(); State.Unknown }
    }
    return State.Unknown
  }

  private fun write(target: File, bytes: ByteArray) {
    directory.mkdirs()
    val temporary = File(directory, "${target.name}.tmp")
    temporary.writeBytes(bytes)
    target.delete()
    temporary.setLastModified(clock())
    if (!temporary.renameTo(target)) temporary.delete()
  }

  private fun switch(): File = File(directory, SWITCH_FILE)
  private fun iconFile(host: String): File = File(directory, "$host.icon")
  private fun missingFile(host: String): File = File(directory, "$host.none")

  companion object {
    const val SWITCH_FILE = "enabled"
    const val FOUND_TTL_MS = 7L * 24 * 60 * 60 * 1000
    const val MISSING_TTL_MS = 6L * 60 * 60 * 1000
    const val UNREACHED_TTL_MS = 2L * 60 * 1000
    const val ICON_MAX_BYTES = 256 * 1024
    const val PARALLEL = 4
  }
}
