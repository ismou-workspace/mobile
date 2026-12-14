package net.ismou.contacts

import java.security.MessageDigest

/*
 * What to do about a contact's photo, decided from facts alone (no Android, no network), so each
 * decision is tested on the JVM. The phone keeps, on the raw contact, the `fileId` of the photo it
 * last took from the core (`SYNC3`) and the hash of the photo it last sent or took (`SYNC4`).
 */

/** The longest side of a photo sent to the core: it keeps 512 px, so this leaves room to crop. */
internal const val UPLOAD_MAX_SIDE = 1024

/** What the core accepts (`MAX_IMAGE_UPLOAD_BYTES`), less the multipart envelope. */
internal const val UPLOAD_MAX_BYTES = 4_500_000

/** What a photo may weigh coming down: the core's own files are WebP of at most 512 px. */
internal const val DOWNLOAD_MAX_BYTES = 5 * 1024 * 1024

internal enum class PhotoPush {
  /** The phone's photo is the one last synced. */
  Nothing,

  /** A photo the core doesn't have. */
  Upload,

  /** The photo was removed on the phone: the core draws a face instead. */
  Remove,
}

/**
 * What a contact changed on the phone means for its photo.
 * @param hash the hash of the phone's photo now, `null` without one.
 * @param syncedHash the hash of the photo last sent or taken, `null` if none was.
 */
internal fun photoPush(hash: String?, syncedHash: String?): PhotoPush =
  when {
    hash == syncedHash -> PhotoPush.Nothing
    hash != null -> PhotoPush.Upload
    else -> PhotoPush.Remove
  }

internal enum class PhotoPull {
  Nothing,

  /** The core's photo isn't the one on the phone. */
  Download,

  /** The core drew a face over the photo we put on the phone: it goes. */
  Clear,
}

/**
 * What the core's avatar means for the phone's photo. A generated face never goes to the phone
 * (it would replace the initials the phone draws, with art nobody chose), and a photo the person
 * put there themselves, never sent, is not ours to remove.
 * @param fileId the `fileId` of the core's photo, `null` when its avatar is a generated face.
 * @param onPhone the `fileId` of the photo we last took from the core, `null` if none.
 */
internal fun photoPull(fileId: String?, onPhone: String?): PhotoPull =
  when {
    fileId != null -> if (fileId == onPhone) PhotoPull.Nothing else PhotoPull.Download
    onPhone != null -> PhotoPull.Clear
    else -> PhotoPull.Nothing
  }

/** The size of a photo of [width] x [height] fitted within [max] on its longest side (never enlarged). */
internal fun fittedSize(width: Int, height: Int, max: Int): Pair<Int, Int> {
  val longest = maxOf(width, height)
  if (longest <= max) return width to height
  val scale = max.toDouble() / longest
  return maxOf(1, Math.round(width * scale).toInt()) to maxOf(1, Math.round(height * scale).toInt())
}

internal fun sha256Hex(bytes: ByteArray): String =
  MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
