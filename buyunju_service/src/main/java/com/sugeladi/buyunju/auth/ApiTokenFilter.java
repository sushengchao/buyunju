package com.sugeladi.buyunju.auth;

import com.sugeladi.buyunju.util.JwtUtils;
import org.apache.shiro.web.filter.AccessControlFilter;

import javax.servlet.ServletRequest;
import javax.servlet.ServletResponse;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;

public class ApiTokenFilter extends AccessControlFilter {
    public static final String USERNAME_ATTRIBUTE = "com.sugeladi.buyunju.auth.username";

    private final JwtUtils tokens;

    public ApiTokenFilter(JwtUtils tokens) {
        this.tokens = tokens;
    }

    @Override
    protected boolean isAccessAllowed(ServletRequest request, ServletResponse response, Object mappedValue) {
        String username = tokens.parse(((HttpServletRequest) request).getHeader("Authorization"));
        if (username == null || username.isEmpty()) {
            return false;
        }
        request.setAttribute(USERNAME_ATTRIBUTE, username);
        return true;
    }

    @Override
    protected boolean onAccessDenied(ServletRequest request, ServletResponse response) throws IOException {
        HttpServletResponse http = (HttpServletResponse) response;
        http.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        http.setHeader("WWW-Authenticate", "Bearer");
        http.setHeader("Cache-Control", "no-store");
        http.setContentType("application/json;charset=UTF-8");
        http.getWriter().write("{\"code\":\"UNAUTHORIZED\",\"message\":\"请先登录。\"}");
        return false;
    }
}
