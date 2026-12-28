package net.ismou.contacts

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream

/**
 * A photo of the phone as the JPEG sent to the core: fitted within [UPLOAD_MAX_SIDE], at quality 85,
 * lowered until it fits what the core accepts. `null` when the bytes are no image.
 */
internal fun jpegForUpload(photo: ByteArray): ByteArray? {
  val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  BitmapFactory.decodeByteArray(photo, 0, photo.size, bounds)
  if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
  val bitmap = BitmapFactory.decodeByteArray(photo, 0, photo.size) ?: return null
  val (width, height) = fittedSize(bitmap.width, bitmap.height, UPLOAD_MAX_SIDE)
  val fitted = if (width == bitmap.width && height == bitmap.height) bitmap else Bitmap.createScaledBitmap(bitmap, width, height, true)
  try {
    var quality = 85
    while (true) {
      val out = ByteArrayOutputStream()
      fitted.compress(Bitmap.CompressFormat.JPEG, quality, out)
      if (out.size() <= UPLOAD_MAX_BYTES || quality <= 40) return out.toByteArray()
      quality -= 15
    }
  } finally {
    if (fitted !== bitmap) fitted.recycle()
    bitmap.recycle()
  }
}
