package net.ismou.pass.autofill

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.service.autofill.InlinePresentation
import android.view.inputmethod.InlineSuggestionsRequest
import androidx.autofill.inline.v1.InlineSuggestionUi

/**
 * The inline presentations of the suggestion strip: one slice per suggestion, drawn in the spec the
 * keyboard gave (its size and style). A slice carries one line ([ChipLabels]) and an icon: never a password. Callers check the API level (Android 11): the keyboard's request is null below.
 */
internal object InlinePresentations {
  /** The presentation of the suggestion at [position] of the strip, labelled [title]; `null` when the keyboard gave no spec. */
  fun of(
    context: Context,
    request: InlineSuggestionsRequest,
    position: Int,
    title: CharSequence,
    icon: Int = R.drawable.pass_autofill_mark,
  ): InlinePresentation? {
    val specs = request.inlinePresentationSpecs
    if (specs.isEmpty()) return null
    // The keyboard's specs are its sizes: one spec serves every position past the last, which the keyboard allows.
    val spec = specs[position.coerceAtMost(specs.lastIndex)]
    val slice = InlineSuggestionUi.newContentBuilder(attributionOf(context))
      .setTitle(title)
      .setContentDescription(title)
      .setStartIcon(Icon.createWithResource(context, icon))
      .build()
      .slice
    return InlinePresentation(slice, spec, false)
  }

  /** The attribution of a suggestion: the Pass app's launcher entry, so a tap on the attribution opens Pass. */
  private fun attributionOf(context: Context): PendingIntent {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    return PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_IMMUTABLE)
  }
}
