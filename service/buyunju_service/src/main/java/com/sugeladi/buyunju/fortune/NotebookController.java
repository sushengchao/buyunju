package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.auth.ApiTokenFilter;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import javax.servlet.http.HttpServletResponse;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.time.DateTimeException;
import java.util.List;

@RestController
@RequestMapping("/api/v1/me")
public class NotebookController {
    private static final String USER = ApiTokenFilter.USERNAME_ATTRIBUTE;
    private final JdbcTemplate jdbc;

    public NotebookController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @ModelAttribute
    public void privateResponse(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
    }

    public static class Contact {
        public String id, name;
        public ZodiacSign sign;
        public Relationship relation;
    }

    @GetMapping("/contacts")
    public List<Contact> contacts(@RequestAttribute(USER) String user) {
        return jdbc.query("SELECT id,nickname,zodiac,relation_type FROM zodiac_contact WHERE username=? ORDER BY id DESC",
                (row, index) -> {
                    Contact contact = new Contact();
                    contact.id = row.getString(1);
                    contact.name = row.getString(2);
                    contact.sign = ZodiacSign.valueOf(row.getString(3));
                    contact.relation = Relationship.valueOf(row.getString(4));
                    return contact;
                }, user);
    }

    @PutMapping("/contacts")
    public List<Contact> saveContact(@RequestAttribute(USER) String user, @RequestBody Contact contact) {
        if (contact.name == null || contact.name.trim().isEmpty() || contact.name.length() > 32
                || contact.sign == null || contact.relation == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请填写称呼、星座和关系。");
        }
        jdbc.update("INSERT INTO zodiac_contact(username,nickname,zodiac,relation_type) VALUES(?,?,?,?) "
                + "ON DUPLICATE KEY UPDATE zodiac=VALUES(zodiac),relation_type=VALUES(relation_type)",
                user, contact.name.trim(), contact.sign.name(), contact.relation.name());
        return contacts(user);
    }

    @DeleteMapping("/contacts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteContact(@RequestAttribute(USER) String user, @PathVariable("id") long id) {
        if (jdbc.update("DELETE FROM zodiac_contact WHERE username=? AND id=?", user, id) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    private static final String TASK = "/pair-tasks/{sign}/{other}/{relation}/{date}";
    private static final String PAIR = " WHERE username=? AND own_sign=? AND other_sign=? AND relation_type=?";

    private LocalDate taskDay(String date) {
        LocalDate day = LocalDate.parse(date);
        if (day.getYear() < 1000 || day.isAfter(LocalDate.now(ZoneOffset.ofHours(14)))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请检查任务日期。");
        }
        return day;
    }

    @GetMapping(TASK)
    public List<String> tasks(@RequestAttribute(USER) String user, @PathVariable("sign") ZodiacSign sign,
                              @PathVariable("other") ZodiacSign other, @PathVariable("relation") Relationship relation,
                              @PathVariable("date") String date) {
        LocalDate day = taskDay(date);
        return jdbc.query("SELECT task_day FROM pair_task_checkin" + PAIR
                        + " AND task_day BETWEEN ? AND ? ORDER BY task_day",
                (row, index) -> row.getString(1), user, sign.name(), other.name(), relation.name(),
                day.minusDays(6).toString(), day.toString());
    }

    @PutMapping(TASK)
    public List<String> complete(@RequestAttribute(USER) String user, @PathVariable("sign") ZodiacSign sign,
                                  @PathVariable("other") ZodiacSign other, @PathVariable("relation") Relationship relation,
                                  @PathVariable("date") String date) {
        jdbc.update("INSERT INTO pair_task_checkin(username,own_sign,other_sign,relation_type,task_day) "
                        + "VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE task_day=VALUES(task_day)",
                user, sign.name(), other.name(), relation.name(), taskDay(date).toString());
        return tasks(user, sign, other, relation, date);
    }

    @DeleteMapping(TASK)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void undo(@RequestAttribute(USER) String user, @PathVariable("sign") ZodiacSign sign,
                     @PathVariable("other") ZodiacSign other, @PathVariable("relation") Relationship relation,
                     @PathVariable("date") String date) {
        jdbc.update("DELETE FROM pair_task_checkin" + PAIR + " AND task_day=?",
                user, sign.name(), other.name(), relation.name(), taskDay(date).toString());
    }

    public static class Entry {
        public String date, sign;
        public Integer mood;
        public String note = "";
        public Boolean helpful;
        public boolean favorite;
    }

    public static class AnnualEntry {
        public String date, sign;
        public Integer mood;
        public Boolean helpful;
        public boolean favorite, hasNote;
    }

    @GetMapping("/journal/annual")
    public List<AnnualEntry> annual(@RequestAttribute(USER) String user, @RequestParam("year") int year) {
        if (year < 1000 || year > 9999) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请填写四位年份。");
        }
        // The year view only needs the presence of a note. Keep personal text out of the result set.
        return jdbc.query("SELECT reading_day,zodiac,mood,helpful,favorite,CHAR_LENGTH(TRIM(note)) "
                        + "FROM fortune_journal WHERE username=? AND reading_day BETWEEN ? AND ? "
                        + "ORDER BY reading_day,zodiac", (row, index) -> {
                    AnnualEntry entry = new AnnualEntry();
                    entry.date = row.getString(1);
                    entry.sign = row.getString(2);
                    entry.mood = row.getInt(3);
                    if (row.wasNull()) entry.mood = null;
                    entry.helpful = row.getBoolean(4);
                    if (row.wasNull()) entry.helpful = null;
                    entry.favorite = row.getBoolean(5);
                    entry.hasNote = row.getInt(6) > 0;
                    return entry;
                }, user, year + "-01-01", year + "-12-31");
    }

    @GetMapping("/journal")
    public List<Entry> journal(@RequestAttribute(USER) String user,
                               @RequestParam(value = "month", required = false) String month,
                               @RequestParam(value = "favorites", defaultValue = "false") boolean favorites) {
        String sql = "SELECT reading_day,zodiac,mood,note,helpful,favorite FROM fortune_journal WHERE username=?";
        java.util.ArrayList<Object> args = new java.util.ArrayList<>();
        args.add(user);
        if (month != null) {
            YearMonth selected = YearMonth.parse(month);
            sql += " AND reading_day BETWEEN ? AND ?";
            args.add(selected.atDay(1).toString());
            args.add(selected.atEndOfMonth().toString());
        }
        if (favorites) sql += " AND favorite=true";
        return jdbc.query(sql + " ORDER BY reading_day DESC,zodiac", (row, index) -> {
            Entry entry = new Entry();
            entry.date = row.getString(1);
            entry.sign = row.getString(2);
            entry.mood = row.getInt(3);
            if (row.wasNull()) entry.mood = null;
            entry.note = row.getString(4);
            entry.helpful = row.getBoolean(5);
            if (row.wasNull()) entry.helpful = null;
            entry.favorite = row.getBoolean(6);
            return entry;
        }, args.toArray());
    }

    @ExceptionHandler(ResponseStatusException.class)
    public org.springframework.http.ResponseEntity<?> failed(ResponseStatusException error) {
        return org.springframework.http.ResponseEntity.status(error.getStatus()).body(
                java.util.Collections.singletonMap("message", error.getReason() == null ? "记录不存在。" : error.getReason()));
    }

    @ExceptionHandler({DateTimeException.class, org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,
            org.springframework.http.converter.HttpMessageNotReadableException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public void invalidDate() {}

    @PutMapping("/journal/{sign}/{date}")
    public Entry save(@RequestAttribute(USER) String user, @PathVariable("sign") ZodiacSign sign,
                      @PathVariable("date") String date, @RequestBody Entry entry) {
        LocalDate day = LocalDate.parse(date);
        if (day.getYear() < 1000 || day.getYear() > 9999 || entry.note == null || entry.note.length() > 1000
                || (entry.mood != null && (entry.mood < 1 || entry.mood > 5))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请检查日期、心情或日记长度。");
        }
        entry.date = day.toString();
        entry.sign = sign.name();
        jdbc.update("INSERT INTO fortune_journal(username,zodiac,reading_day,mood,note,helpful,favorite) "
                + "VALUES(?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE mood=VALUES(mood),note=VALUES(note),"
                + "helpful=VALUES(helpful),favorite=VALUES(favorite)", user, entry.sign, entry.date,
                entry.mood, entry.note, entry.helpful, entry.favorite);
        return entry;
    }

    @DeleteMapping("/journal/{sign}/{date}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@RequestAttribute(USER) String user, @PathVariable("sign") ZodiacSign sign,
                       @PathVariable("date") String date) {
        if (jdbc.update("DELETE FROM fortune_journal WHERE username=? AND zodiac=? AND reading_day=?",
                user, sign.name(), LocalDate.parse(date).toString()) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }
}
