package com.csymvoul.expenses.domain

import com.csymvoul.expenses.model.Expense
import com.csymvoul.expenses.model.Goals
import java.time.LocalDate
import java.time.LocalTime
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.time.ZonedDateTime

/** When the evening reminder fires and what it says. */
object Reminder {
    val TIME: LocalTime = LocalTime.of(21, 30)

    /** The next [time] strictly after [now]: today if it is still ahead, otherwise tomorrow. */
    fun nextTrigger(now: ZonedDateTime, time: LocalTime = TIME): ZonedDateTime {
        val today = now.toLocalDate().atTime(time).atZone(now.zone)
        return if (now.isBefore(today)) today else now.toLocalDate().plusDays(1).atTime(time).atZone(now.zone)
    }

    /**
     * Exact alarms fire at 21:30 even when the phone is idle; inexact ones may arrive hours late.
     * Before Android 12 every app may use them; from Android 12 only when the system allows it.
     */
    fun useExactAlarm(sdk: Int, canScheduleExact: Boolean): Boolean = sdk < 31 || canScheduleExact

    /** "21:30" → 21:30; null for anything else. */
    fun parseTime(text: String): LocalTime? =
        Regex("^([01]\\d|2[0-3]):([0-5]\\d)$").matchEntire(text)?.let { LocalTime.of(it.groupValues[1].toInt(), it.groupValues[2].toInt()) }

    data class Message(val title: String, val text: String)

    private val MONTH = DateTimeFormatter.ofPattern("MMMM", Locale.ENGLISH)

    /** "December: €1,184.30", with ", 79% of your ward" when the whole month has a ward. */
    private fun monthLine(expenses: List<Expense>, month: YearMonth, goals: Goals, words: Words): String {
        val total = expenses.filter { YearMonth.from(it.date) == month }.sumOf { it.myShareCents }
        val ward = goals.goalFor(null, month)?.let { ", ${GoalProgress(it.cents, total).percent}% of your ${words.ward}" }.orEmpty()
        return "${month.format(MONTH)}: ${Money.format(total)}$ward"
    }

    /**
     * The owl for [today]: the day's count and total, then where the month stands. Short enough for two lines
     * on a lock screen. Same wording as the web app (web/js/reminder.js). Tapping it opens the app.
     */
    fun message(expenses: List<Expense>, today: LocalDate, words: Words = Words.WIZARD, goals: Goals = Goals()): Message {
        val todays = expenses.filter { it.date == today }
        val month = monthLine(expenses, YearMonth.from(today), goals, words)
        if (todays.isEmpty()) return Message(words.owlNothing, "No expenses today · $month")
        val count = if (todays.size == 1) "1 expense" else "${todays.size} expenses"
        return Message(words.owlSome, "Today: $count, ${Money.format(todays.sumOf { it.myShareCents })} · $month")
    }
}
