package com.sugeladi.buyunju.filter;

import javax.servlet.*;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;

/** The browser UI and API share one origin. Android uses its native HTTPS transport. */
public class CostFilter implements Filter {
    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest req = (HttpServletRequest) request;
        HttpServletResponse resp = (HttpServletResponse) response;
        String path = req.getRequestURI();
        resp.setHeader("X-Content-Type-Options", "nosniff");
        resp.setHeader("Referrer-Policy", "no-referrer");
        resp.setHeader("X-Frame-Options", "DENY");
        resp.setHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
        resp.setHeader("Content-Security-Policy", "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'");
        if(path.startsWith("/api/")) {
            resp.setHeader("Cache-Control", "private, no-store");
            if("cross-site".equals(req.getHeader("Sec-Fetch-Site"))){
                resp.setStatus(403);
                return;
            }
        } else {
            resp.setHeader("Cache-Control", "no-cache");
        }
        chain.doFilter(request, response);
    }
}

