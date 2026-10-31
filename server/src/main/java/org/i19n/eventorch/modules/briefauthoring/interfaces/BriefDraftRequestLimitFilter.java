package org.i19n.eventorch.modules.briefauthoring.interfaces;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Bounds public JSON before deserialization, including requests sent directly to the API. */
@Component
public class BriefDraftRequestLimitFilter extends OncePerRequestFilter {
    private static final int MAX_BYTES = 400_000;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !(request.getRequestURI().startsWith("/api/v1/public/brief-drafts")
            && (request.getMethod().equals("POST") || request.getMethod().equals("PATCH")));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getContentLengthLong() > MAX_BYTES) {
            reject(response);
            return;
        }
        byte[] bytes = request.getInputStream().readNBytes(MAX_BYTES + 1);
        if (bytes.length > MAX_BYTES) {
            reject(response);
            return;
        }
        chain.doFilter(new HttpServletRequestWrapper(request) {
            @Override public ServletInputStream getInputStream() {
                var body = new ByteArrayInputStream(bytes);
                return new ServletInputStream() {
                    @Override public int read() { return body.read(); }
                    @Override public int read(byte[] buffer, int offset, int length) { return body.read(buffer, offset, length); }
                    @Override public boolean isFinished() { return body.available() == 0; }
                    @Override public boolean isReady() { return true; }
                    @Override public void setReadListener(ReadListener listener) { throw new UnsupportedOperationException("Synchronous JSON requests only"); }
                };
            }
        }, response);
    }

    private void reject(HttpServletResponse response) throws IOException {
        response.setStatus(413);
        response.setContentType("application/json");
        response.setHeader("Cache-Control", "no-store");
        response.getWriter().write("{\"code\":\"INVALID_INPUT\",\"message\":\"The brief request is too large.\"}");
    }
}
