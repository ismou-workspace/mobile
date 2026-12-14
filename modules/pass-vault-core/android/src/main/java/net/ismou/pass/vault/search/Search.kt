package net.ismou.pass.vault.search

import java.text.Normalizer
import java.util.Locale

/**
 * Text as searches compare it: lower case, without accents (search.ts's `normalizeSearch`). The web
 * removes the `Diacritic` property; here the combining marks (`\p{M}`), which cover the accents.
 */
object Search {
  private val MARKS = Regex("\\p{M}+")

  fun normalize(text: String): String =
    MARKS.replace(Normalizer.normalize(text, Normalizer.Form.NFD), "").lowercase(Locale.ROOT)
}
