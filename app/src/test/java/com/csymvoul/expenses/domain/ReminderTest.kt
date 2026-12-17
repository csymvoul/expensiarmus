package com.csymvoul.expenses.domain

import com.csymvoul.expenses.model.Category
import com.csymvoul.expenses.model.Expense
import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.ZonedDateTime

class ReminderTest {
    private val athens = ZoneId.of("Europe/Athens")
    private fun at(text: String) = ZonedDateTime.of(LocalDateTime.parse(text), athens)

    @Test fun `before 21_30 fires today`() =
        assertEquals(at("2026-11-22T21:30"), Reminder.nextTrigger(at("2026-11-22T09:00")))

    @Test fun `at or after 21_30 fires tomorrow`() {
        assertEquals(at("2026-11-23T21:30"), Reminder.nextTrigger(at("2026-11-22T21:30")))
        assertEquals(at("2026-11-23T21:30"), Reminder.nextTrigger(at("2026-11-22T23:59")))
    }

    @Test fun `end of month and year roll over`() =
        assertEquals(at("2027-01-01T21:30"), Reminder.nextTrigger(at("2026-12-31T22:00")))

    @Test fun `stays at 21_30 local time across the clock change`() {
        // Greece goes back to winter time on 25 Oct 2026.
        val next = Reminder.nextTrigger(at("2026-10-24T22:00"))
        assertEquals(at("2026-10-25T21:30"), next)
        assertEquals(21, next.hour)
        assertEquals(30, next.minute)
    }

    @Test fun `exact alarm before android 12 always`() {
        assertEquals(true, Reminder.useExactAlarm(sdk = 26, canScheduleExact = false))
        assertEquals(true, Reminder.useExactAlarm(sdk = 30, canScheduleExact = false))
    }

    @Test fun `exact alarm from android 12 only when allowed`() {
        assertEquals(true, Reminder.useExactAlarm(sdk = 31, canScheduleExact = true))
        assertEquals(false, Reminder.useExactAlarm(sdk = 31, canScheduleExact = false))
        assertEquals(true, Reminder.useExactAlarm(sdk = 35, canScheduleExact = true))
        assertEquals(false, Reminder.useExactAlarm(sdk = 35, canScheduleExact = false))
    }

    private val today = LocalDate.of(2026, 11, 22)
    private fun e(date: LocalDate, cents: Long, percent: Int = 100) =
        Expense(date.toString() + cents, date, "x", cents, Category.OTHER, percent)

    @Test fun `nothing recorded today`() {
        val m = Reminder.message(listOf(e(today.minusDays(1), 500)), today)
        assertEquals("🦉 Owl post: did you forget the ledger?", m.title)
        assertEquals("No expenses today · November: €5.00", m.text)
    }

    @Test fun `some expenses today uses my share`() {
        val m = Reminder.message(listOf(e(today, 1_000), e(today, 3_000, 50), e(today.minusDays(1), 9_999)), today)
        assertEquals("🦉 Owl post: anything else for the ledger?", m.title)
        assertEquals("Today: 2 expenses, €25.00 · November: €124.99", m.text)
    }

    @Test fun `one expense is singular`() =
        assertEquals("Today: 1 expense, €4.50 · November: €4.50", Reminder.message(listOf(e(today, 450)), today).text)

    @Test fun `the owl says where the month stands, with the whole-month ward, in two short lines`() {
        val d = LocalDate.of(2026, 12, 17)
        fun x(date: LocalDate, cents: Long, c: Category, pct: Int = 100) = Expense("$date$cents$c", date, "x", cents, c, pct)
        val list = listOf(x(d, 4_200, Category.SUPERMARKET), x(d, 1_000, Category.FUEL), x(d, 3_000, Category.OTHER, 50), x(LocalDate.of(2026, 12, 2), 110_000, Category.RENT), x(LocalDate.of(2026, 11, 30), 9_999, Category.OTHER))
        val goals = com.csymvoul.expenses.model.Goals().set(null, java.time.YearMonth.of(2026, 12), 150_000, onwards = true)
        val some = Reminder.message(list, d, Words.WIZARD, goals).text
        assertEquals("Today: 3 expenses, €67.00 · December: €1,167.00, 78% of your ward", some)
        org.junit.Assert.assertTrue(some.length <= 70)
        assertEquals("No expenses today · December: €1,167.00, 78% of your goal", Reminder.message(list, d.plusDays(1), Words.PLAIN, goals).text)
        val catOnly = com.csymvoul.expenses.model.Goals().set(Category.RENT, java.time.YearMonth.of(2026, 12), 100_000, onwards = true)
        assertEquals("No expenses today · December: €1,167.00", Reminder.message(list, d.plusDays(1), Words.WIZARD, catOnly).text)
    }

    @Test fun `tapping the owl opens the app, not Quick add`() {
        val notifier = java.io.File("src/main/java/com/csymvoul/expenses/reminder/OwlNotifier.kt").readText()
        val show = notifier.substring(notifier.indexOf("fun show("), notifier.indexOf("fun showRecap("))
        org.junit.Assert.assertFalse(show.contains("EXTRA_RECORD"))
        org.junit.Assert.assertTrue(show.contains("Reminder.message(data.expenses, LocalDate.now(), AppSettings.get(context).words, data.goals)"))
    }
}
