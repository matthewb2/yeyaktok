package com.yeyaktalk.controller;

import com.yeyaktalk.domain.User;
import com.yeyaktalk.dto.UserDtos;
import com.yeyaktalk.dto.UserDtos.*;
import com.yeyaktalk.service.ApiException;
import com.yeyaktalk.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/users")
public class UserController {
    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping({"", "/"})
    public ResponseEntity<SignupResponse> signup(@RequestBody SignupRequest req) {
        UserResponse user = userService.signup(req);
        return ResponseEntity.status(HttpStatus.CREATED).body(new SignupResponse(1, user));
    }

    @GetMapping({"", "/"})
    public UserListResponse list(
        @RequestParam(name = "_id", required = false) Long id,
        @RequestParam(required = false) String email,
        @RequestParam(required = false) String name,
        @RequestParam(required = false) String phone,
        @RequestParam(required = false) String type,
        @RequestParam(required = false) String address,
        @RequestParam(required = false) String custom,
        @RequestParam(required = false) Integer page,
        @RequestParam(required = false) Integer limit,
        @RequestParam(required = false) String sort
    ) {
        return userService.list(id, email, name, phone, type, address, custom, page, limit, sort);
    }

    @GetMapping("/email")
    public OkResponse checkEmail(@RequestParam(required = false) String email) {
        userService.checkEmail(email);
        return new OkResponse(1);
    }

    @GetMapping("/name")
    public OkResponse checkName(@RequestParam(required = false) String name) {
        userService.checkName(name);
        return new OkResponse(1);
    }

    @PostMapping("/signup/oauth")
    public ResponseEntity<SignupResponse> signupOAuth(@RequestBody OAuthSignupRequest req) {
        UserResponse user = userService.signupOAuth(req);
        return ResponseEntity.status(HttpStatus.CREATED).body(new SignupResponse(1, user));
    }

    @PostMapping("/login")
    public LoginResponse login(
        @RequestBody LoginRequest req,
        @RequestParam(required = false, name = "expiresIn") String expiresIn
    ) {
        return userService.login(req, expiresIn);
    }

    @PostMapping("/login/with")
    public LoginResponse loginWith(
        @RequestBody LoginWithRequest req,
        @RequestParam(required = false, name = "expiresIn") String expiresIn
    ) {
        return userService.loginWith(req, expiresIn);
    }

    @PostMapping("/login/kakao")
    public ResponseEntity<Map<String, Object>> loginKakao(@RequestBody(required = false) KakaoLoginRequest req) {
        // Kakao OAuth code exchange requires external Kakao API credentials/flow.
        // Return a clear error instead of pretending success.
        throw new ApiException(HttpStatus.NOT_IMPLEMENTED,
            "카카오 로그인은 카카오 API 키/리다이렉트 설정이 필요합니다. 현재 서버에는 카카오 연동이 설정되지 않았습니다.");
    }

    @GetMapping("/{id:\\d+}/bookmarks")
    public Map<String, Object> bookmarks(@PathVariable Long id) {
        // Ensure user exists
        userService.getById(id);
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("byUser", java.util.List.of());
        item.put("user", java.util.List.of());
        item.put("product", java.util.List.of());
        item.put("post", java.util.List.of());
        return Map.of("ok", 1, "item", item);
    }

    @GetMapping("/{id:\\d+}")
    public Map<String, Object> getUser(@PathVariable Long id) {
        User user = userService.getById(id);
        return Map.of("ok", 1, "item", UserDtos.fullDetail(user, null));
    }

    @GetMapping("/{id:\\d+}/**")
    public Map<String, Object> getUserAttribute(@PathVariable Long id, HttpServletRequest request) {
        String uri = request.getRequestURI();
        String prefix = "/users/" + id + "/";
        String attrPath = uri.startsWith(prefix) ? uri.substring(prefix.length()) : "";
        if (attrPath.isBlank() || attrPath.equals("bookmarks")) {
            // bookmarks handled above, but just in case
            throw new ApiException(HttpStatus.NOT_FOUND, "/users/" + id + " 리소스를 찾을 수 없습니다.");
        }
        // normalize: remove trailing slash
        if (attrPath.endsWith("/")) attrPath = attrPath.substring(0, attrPath.length() - 1);
        Map<String, Object> item = userService.getSingleAttribute(id, attrPath);
        return Map.of("ok", 1, "item", item);
    }
}
