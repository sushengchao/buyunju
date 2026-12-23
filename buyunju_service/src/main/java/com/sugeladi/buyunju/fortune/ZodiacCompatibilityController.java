package com.sugeladi.buyunju.fortune;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

@RestController
public class ZodiacCompatibilityController {
    public static final String PATH = "/api/v1/zodiac/compatibility";

    @GetMapping(path = PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public ZodiacCompatibility compatibility(@RequestParam(value = "sign", required = false) String sign,
                                             @RequestParam(value = "with", required = false) String other,
                                             @RequestParam(value = "relation", defaultValue = "LOVE") Relationship relation) {
        return new ZodiacCompatibility(parseSign(sign, "请选择有效的本人星座。"),
                other == null ? null : parseSign(other, "请选择有效的对方星座。"), relation);
    }

    private static ZodiacSign parseSign(String input, String error) {
        if (input != null) {
            try {
                return ZodiacSign.valueOf(input.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException invalidSign) {
                throw new InvalidSignException(error);
            }
        }
        throw new InvalidSignException(error);
    }

    @ExceptionHandler(org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> invalidRelation() {
        return java.util.Collections.singletonMap("message", "请选择有效的关系。");
    }

    @ExceptionHandler(InvalidSignException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> invalid(InvalidSignException exception) {
        Map<String, String> result = new LinkedHashMap<>();
        result.put("code", "INVALID_ZODIAC_SIGN");
        result.put("message", exception.getMessage());
        return result;
    }

    private static class InvalidSignException extends IllegalArgumentException {
        InvalidSignException(String message) {
            super(message);
        }
    }
}
