package com.yeyaktalk.service;

import org.springframework.http.HttpStatus;

import java.util.Map;

public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final Map<String, Object> body;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
        this.body = Map.of("ok", 0, "message", message);
    }

    public ApiException(HttpStatus status, String message, Map<String, Object> errors) {
        super(message);
        this.status = status;
        this.body = new java.util.LinkedHashMap<>();
        this.body.put("ok", 0);
        this.body.put("message", message);
        this.body.put("errors", errors);
    }

    public HttpStatus getStatus() { return status; }
    public Map<String, Object> getBody() { return body; }
}
