package com.sugeladi.buyunju.common;

import com.sugeladi.buyunju.auth.ApiTokenFilter;
import com.sugeladi.buyunju.util.JwtUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

@Component
public class TokenInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(
            TokenInterceptor.class);

    private final JwtUtils tokens;

    public TokenInterceptor(JwtUtils tokens) {
        this.tokens = tokens;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler){
        if (request.getMethod().equals("OPTIONS")) {
            response.setStatus(HttpServletResponse.SC_OK);
            return true;
        }
        response.setCharacterEncoding("utf-8");
        if (request.getAttribute(ApiTokenFilter.USERNAME_ATTRIBUTE) != null
                || tokens.parse(request.getHeader("Authorization")) != null) {
            return true;
        }
        log.error("认证失败");
        response.setStatus(HttpServletResponse.SC_NON_AUTHORITATIVE_INFORMATION);
        return false;
    }
}


