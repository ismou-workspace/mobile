package net.ismou.pass.autofill

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class FillPlannerTest {
  private val loginFields = listOf(FieldInfo(0, setOf(Hint.USERNAME)), FieldInfo(1, setOf(Hint.PASSWORD)))

  private fun unlocked(plan: FillPlan): FillPlan.Unlocked {
    assertTrue("expected an unlocked plan, got $plan", plan is FillPlan.Unlocked)
    return plan as FillPlan.Unlocked
  }

  @Test
  fun aLoginMatchingThePageGivesItsUsernameAndPassword() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "s3cret")
    val plan = unlocked(FillPlanner.plan(loginFields, Fixtures.web(), listOf(login), locked = false))
    val first = plan.datasets.first()
    assertEquals(DatasetTitle.Item("l1", "Example", ItemKind.LOGIN, "ada"), first.title)
    assertEquals(mapOf(0 to "ada", 1 to "s3cret"), first.values)
    // The picker's entry comes after the item datasets of its kind.
    assertEquals(DatasetTitle.OtherItems(ItemKind.LOGIN), plan.datasets.last().title)
    assertEquals(setOf(ItemKind.LOGIN), plan.kinds)
  }

  @Test
  fun aCardHintNeverGivesALoginDataset() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "s3cret")
    val card = Fixtures.card("c1", "Visa", number = "4111", holder = "ADA", month = "07", year = "2031", code = "123")
    val fields = listOf(FieldInfo(0, setOf(Hint.CARD_NUMBER)), FieldInfo(1, setOf(Hint.CARD_CODE)))
    val plan = unlocked(FillPlanner.plan(fields, Fixtures.web(), listOf(login, card), locked = false))
    assertTrue(plan.datasets.none { it.title is DatasetTitle.Item && (it.title as DatasetTitle.Item).kind == ItemKind.LOGIN })
    assertTrue(plan.datasets.none { it.title == DatasetTitle.OtherItems(ItemKind.LOGIN) })
    assertEquals(DatasetTitle.Item("c1", "Visa", ItemKind.CARD), plan.datasets.first().title)
    assertEquals(mapOf(0 to "4111", 1 to "123"), plan.datasets.first().values)
  }

  @Test
  fun aLoginHintNeverGivesACardDataset() {
    val card = Fixtures.card("c1", "Visa", number = "4111")
    val plan = unlocked(FillPlanner.plan(loginFields, Fixtures.web(), listOf(card), locked = false))
    assertTrue(plan.datasets.none { it.title is DatasetTitle.Item })
    assertEquals(setOf(ItemKind.LOGIN), plan.kinds)
  }

  @Test
  fun anEmailFieldIsAnIdentityUnlessThePageAsksForAPassword() {
    val identity = Fixtures.identity("i1", "Me", first = "Ada", last = "Lovelace", email = "ada@example.org")
    val email = listOf(FieldInfo(0, setOf(Hint.NAME)), FieldInfo(1, setOf(Hint.EMAIL)))
    val plan = unlocked(FillPlanner.plan(email, Fixtures.web(), listOf(identity), locked = false))
    assertEquals(setOf(ItemKind.IDENTITY), plan.kinds)
    assertEquals(mapOf(0 to "Ada Lovelace", 1 to "ada@example.org"), plan.datasets.first().values)

    val withPassword = listOf(FieldInfo(0, setOf(Hint.EMAIL)), FieldInfo(1, setOf(Hint.PASSWORD)))
    assertEquals(setOf(ItemKind.LOGIN), unlocked(FillPlanner.plan(withPassword, Fixtures.web(), emptyList(), false)).kinds)
  }

  @Test
  fun aPasswordInputWithoutHintsIsStillALoginField() {
    val fields = listOf(FieldInfo(0, setOf(Hint.PASSWORD)))
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "s3cret")
    val plan = unlocked(FillPlanner.plan(fields, Fixtures.web(), listOf(login), locked = false))
    assertEquals(mapOf(0 to "s3cret"), plan.datasets.first().values)
  }

  @Test
  fun aLockedVaultGivesOneAuthenticationEntryAndReadsNothing() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "s3cret")
    val plan = FillPlanner.plan(loginFields, Fixtures.web(), listOf(login), locked = true)
    assertEquals(FillPlan.Locked(listOf(0, 1), setOf(ItemKind.LOGIN)), plan)
  }

  @Test
  fun noMatchingLoginGivesNoItemDatasetButKeepsThePickerEntry() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "s3cret")
    val plan = unlocked(FillPlanner.plan(loginFields, Fixtures.web("other.org"), listOf(login), locked = false))
    assertEquals(listOf<PlannedDataset>(PlannedDataset(DatasetTitle.OtherItems(ItemKind.LOGIN), mapOf(0 to null, 1 to null))), plan.datasets)
  }

  @Test
  fun anAppMatchesOnlyTheAppLinkedToItsItem() {
    val bank = Fixtures.login("b1", "Bank", "androidapp://com.example.bank", username = "ada", password = "pw")
    val web = Fixtures.login("w1", "Site", "https://example.com", username = "ada", password = "pw")
    val appPlan = unlocked(FillPlanner.plan(loginFields, Caller.App("com.example.bank"), listOf(bank, web), locked = false))
    assertEquals(listOf(DatasetTitle.Item("b1", "Bank", ItemKind.LOGIN, "ada"), DatasetTitle.OtherItems(ItemKind.LOGIN)), appPlan.datasets.map { it.title })

    val otherApp = unlocked(FillPlanner.plan(loginFields, Caller.App("com.example.other"), listOf(bank, web), locked = false))
    assertEquals(listOf(DatasetTitle.OtherItems(ItemKind.LOGIN)), otherApp.datasets.map { it.title })

    // An app link never goes to a web page, and a web address never goes to an app.
    val webPlan = unlocked(FillPlanner.plan(loginFields, Fixtures.web(), listOf(bank), locked = false))
    assertEquals(listOf(DatasetTitle.OtherItems(ItemKind.LOGIN)), webPlan.datasets.map { it.title })
  }

  @Test
  fun aTrashedItemIsNeverOffered() {
    val trashed = Fixtures.login("l1", "Old", "https://example.com", username = "ada", password = "pw", trashed = true)
    val plan = unlocked(FillPlanner.plan(loginFields, Fixtures.web(), listOf(trashed), locked = false))
    assertTrue(plan.datasets.none { it.title is DatasetTitle.Item })
  }

  @Test
  fun anEmptyValueIsLeftOutOfTheDataset() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "")
    val plan = unlocked(FillPlanner.plan(loginFields, Fixtures.web(), listOf(login), locked = false))
    assertEquals(mapOf(0 to "ada"), plan.datasets.first().values)
  }

  @Test
  fun aFieldWithNoValueGivesNothing() {
    assertEquals(FillPlan.Nothing, FillPlanner.plan(listOf(FieldInfo(0, setOf(Hint.ONE_TIME_CODE))), Fixtures.web(), emptyList(), false))
    assertEquals(FillPlan.Nothing, FillPlanner.plan(emptyList(), Fixtures.web(), emptyList(), true))
  }

  @Test
  fun theCardExpiryDateIsMonthAndTwoDigitYear() {
    val card = Fixtures.card("c1", "Visa", number = "4111", month = "07", year = "2031")
    val fields = listOf(FieldInfo(0, setOf(Hint.CARD_EXPIRY_DATE)))
    val plan = unlocked(FillPlanner.plan(fields, Fixtures.web(), listOf(card), locked = false))
    assertEquals(mapOf(0 to "07/31"), plan.datasets.first().values)
  }

  @Test
  fun itemsOfOneKindAreCapped() {
    val logins = (1..(FillPlanner.MAX_ITEMS_PER_KIND + 5)).map {
      Fixtures.login("l$it", "Example $it", "https://example.com", username = "ada$it", password = "pw")
    }
    val plan = unlocked(FillPlanner.plan(loginFields, Fixtures.web(), logins, locked = false))
    assertEquals(FillPlanner.MAX_ITEMS_PER_KIND, plan.datasets.count { it.title is DatasetTitle.Item })
  }

  @Test
  fun aSaveOfANewPasswordForASameUsernameChangesThatLogin() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "old")
    val decision = FillPlanner.decideSave(Fixtures.web(), listOf(login), "ada", "new")
    assertEquals(SaveDecision.ChangePassword("l1", "ada", "new"), decision)
  }

  @Test
  fun aSaveOfTheSameLoginAndPasswordIsNothing() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "pw")
    assertEquals(SaveDecision.None, FillPlanner.decideSave(Fixtures.web(), listOf(login), "ada", "pw"))
    assertEquals(SaveDecision.None, FillPlanner.decideSave(Fixtures.web(), listOf(login), "ada", ""))
  }

  @Test
  fun aSaveOfAnUnknownAccountIsANewLogin() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "pw")
    assertEquals(SaveDecision.New("grace", "pw2"), FillPlanner.decideSave(Fixtures.web(), listOf(login), "grace", "pw2"))
    // Another site's login is not this page's account.
    assertEquals(SaveDecision.New("ada", "pw2"), FillPlanner.decideSave(Fixtures.web("other.org"), listOf(login), "ada", "pw2"))
  }

  @Test
  fun aNewLoginTakesTheCallersTitleAndAddress() {
    val login = FillPlanner.newLogin(Fixtures.web(), "ada", "pw")
    assertEquals("example.com", login.common.title)
    assertEquals(listOf("https://example.com"), login.urls)
    assertEquals("ada", login.username)
    assertEquals("pw", login.password)
    val app = FillPlanner.newLogin(Caller.App("com.example.bank"), "ada", "pw")
    assertEquals(listOf("androidapp://com.example.bank"), app.urls)
  }

  @Test
  fun aLoginFillsOneIdentifierNotADuplicateOne() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "s3cret")
    // A hidden decoy username before the real one, then the password.
    val fields = listOf(
      FieldInfo(0, setOf(Hint.USERNAME)),
      FieldInfo(1, setOf(Hint.EMAIL)),
      FieldInfo(2, setOf(Hint.PASSWORD)),
    )
    val plan = unlocked(FillPlanner.plan(fields, Fixtures.web(), listOf(login), locked = false))
    assertEquals(mapOf(1 to "ada", 2 to "s3cret"), plan.datasets.first().values)
    assertEquals(mapOf(1 to "ada", 2 to "s3cret"), FillPlanner.valuesFor(login, fields))
  }

  @Test
  fun anIdentifierAfterThePasswordIsTheFallbackOnlyWhenNoneComesBefore() {
    val fields = listOf(FieldInfo(0, setOf(Hint.PASSWORD)), FieldInfo(1, setOf(Hint.USERNAME)), FieldInfo(2, setOf(Hint.EMAIL)))
    assertEquals(listOf(0, 1), FillPlanner.loginFields(fields).map { it.index })
  }

  @Test
  fun oneDatasetSetsTheUsernameAndThePasswordTogether() {
    val login = Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "s3cret")
    val plan = unlocked(FillPlanner.plan(loginFields, Fixtures.web(), listOf(login), locked = false))
    assertEquals(1, plan.datasets.count { it.title is DatasetTitle.Item })
    assertEquals(setOf(0, 1), plan.datasets.first().values.keys)
  }

  @Test
  fun aNewPasswordOffersAStrongOneAndTakesNoSavedOne() {
    val fields = listOf(FieldInfo(0, setOf(Hint.USERNAME)), FieldInfo(1, setOf(Hint.PASSWORD, Hint.NEW_PASSWORD)))
    val items = listOf(Fixtures.login("l1", "Example", "https://example.com", username = "ada", password = "old-secret"))
    val plan = FillPlanner.plan(fields, Fixtures.web("example.com"), items, locked = false) as FillPlan.Unlocked
    assertEquals(DatasetTitle.StrongPassword, plan.datasets.first().title)
    assertEquals(mapOf(0 to "ada"), plan.datasets[1].values)
  }

  @Test
  fun aSaveKeepsTheNewPassword() {
    val fields = listOf(FieldInfo(0, setOf(Hint.PASSWORD)), FieldInfo(1, setOf(Hint.PASSWORD, Hint.NEW_PASSWORD)))
    assertEquals(1, FillPlanner.savedPasswordField(fields)?.index)
    assertEquals(0, FillPlanner.savedPasswordField(fields.take(1))?.index)
  }
}
