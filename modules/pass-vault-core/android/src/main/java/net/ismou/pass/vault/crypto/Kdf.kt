package net.ismou.pass.vault.crypto

import net.ismou.pass.vault.WeakKdfException
import org.bouncycastle.crypto.params.Argon2Parameters
import org.bouncycastle.crypto.generators.Argon2BytesGenerator
import java.text.Normalizer

/** How a secret typed by a person becomes a key: Argon2id, with what it costs. */
data class Kdf(
  val algorithm: String = "argon2id",
  /** Memory, in KiB. */
  val memoryKiB: Int,
  val iterations: Int,
  val parallelism: Int,
) {
  companion object {
    /** Bitwarden's defaults, what Pass sets up with and the least it accepts. */
    val DEFAULT = Kdf("argon2id", 64 * 1024, 3, 4)
  }
}

/** Refuses parameters cheaper than the defaults (a server could weaken them) or costlier than a device spends. */
object KdfPolicy {
  private const val MAX_MEMORY_KIB = 1024 * 1024
  private const val MAX_ITERATIONS = 20
  private const val MAX_PARALLELISM = 16

  fun check(kdf: Kdf) {
    if (
      kdf.algorithm != "argon2id" ||
      kdf.memoryKiB < Kdf.DEFAULT.memoryKiB ||
      kdf.iterations < Kdf.DEFAULT.iterations ||
      kdf.parallelism < 1 ||
      kdf.memoryKiB > MAX_MEMORY_KIB ||
      kdf.iterations > MAX_ITERATIONS ||
      kdf.parallelism > MAX_PARALLELISM
    ) {
      throw WeakKdfException()
    }
  }
}

/** Argon2id of a secret typed by a person: 32 bytes. Bouncy Castle's lightweight API, on the JVM and on Android. */
object Argon2id {
  const val OUTPUT_BYTES = 32

  /** The password is NFKC-normalised, then its UTF-8 bytes are hashed (as the web does). */
  fun derive(secret: String, salt: ByteArray, kdf: Kdf): ByteArray {
    KdfPolicy.check(kdf)
    val password = Normalizer.normalize(secret, Normalizer.Form.NFKC).toByteArray(Charsets.UTF_8)
    val params = Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)
      .withSalt(salt)
      .withParallelism(kdf.parallelism)
      .withMemoryAsKB(kdf.memoryKiB)
      .withIterations(kdf.iterations)
      .build()
    val generator = Argon2BytesGenerator()
    generator.init(params)
    val out = ByteArray(OUTPUT_BYTES)
    generator.generateBytes(password, out)
    return out
  }
}
