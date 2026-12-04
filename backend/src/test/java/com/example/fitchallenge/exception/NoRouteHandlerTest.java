package com.example.fitchallenge.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

/** QA-29 phần BE: đường dẫn API không tồn tại trả 404 NOT_FOUND, không phải 500. */
class NoRouteHandlerTest {

    @Test
    void unknownApiPath_returns404NotFound() {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/user/training/4/log");
        ResponseEntity<Map<String, Object>> res = new GlobalExceptionHandler().handleNoRoute(
                new NoResourceFoundException(HttpMethod.GET, "api/user/training/4/log"), new ServletWebRequest(req));
        assertEquals(404, res.getStatusCode().value());
        assertEquals("NOT_FOUND", res.getBody().get("error"));
        assertFalse(String.valueOf(res.getBody().get("message")).contains("Exception"));
    }
}
