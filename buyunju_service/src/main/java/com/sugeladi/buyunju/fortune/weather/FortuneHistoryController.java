package com.sugeladi.buyunju.fortune.weather;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sugeladi.buyunju.auth.ApiTokenFilter;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class FortuneHistoryController {
    public static final String PATH = "/api/v1/me/fortune-history";
    private final FortuneHistoryStore history;

    public FortuneHistoryController(FortuneHistoryStore history) {
        this.history = history;
    }

    @GetMapping(PATH)
    public ResponseEntity<ObjectNode> list(@RequestAttribute(ApiTokenFilter.USERNAME_ATTRIBUTE) String username,
                                           @RequestParam(value = "before", required = false) Long before,
                                           @RequestParam(value = "limit", defaultValue = "12") int limit,
                                           @RequestParam(value = "city", defaultValue = "") String city,
                                           @RequestParam(value = "date", defaultValue = "") String date) {
        if (limit < 1 || limit > 30 || (before != null && before < 1)) {
            throw WeatherFortuneException.invalid("历史记录分页参数无效。");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(history.list(username, before, limit, city.trim(), date));
    }

    @GetMapping(PATH + "/{id}")
    public ResponseEntity<ObjectNode> get(@RequestAttribute(ApiTokenFilter.USERNAME_ATTRIBUTE) String username, @PathVariable("id") long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(history.get(username, id));
    }

    @DeleteMapping(PATH + "/{id}")
    public ResponseEntity<Void> delete(@RequestAttribute(ApiTokenFilter.USERNAME_ATTRIBUTE) String username, @PathVariable("id") long id) {
        history.delete(username, id);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
