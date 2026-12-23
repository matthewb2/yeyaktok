package com.yeyaktalk.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.yeyaktalk.domain.User;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class UserDtos {
    public static final ZoneId KST = ZoneId.of("Asia/Seoul");
    public static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy.MM.dd HH:mm:ss").withZone(KST);

    public record SignupRequest(
        String email,
        String password,
        String name,
        String phone,
        String address,
        String type,
        String image,
        Map<String, Object> extra
    ) {}

    public record LoginRequest(
        String email,
        String password
    ) {}

    public record OAuthSignupRequest(
        String type,
        String loginType,
        String email,
        String name,
        String image,
        Map<String, Object> extra
    ) {}

    public record LoginWithRequest(
        String providerAccountId
    ) {}

    public record KakaoLoginRequest(
        String code,
        String redirect_uri,
        Map<String, Object> user
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record UserResponse(
        @JsonProperty("_id") Long id,
        String email,
        String name,
        String type,
        String phone,
        String address,
        String image,
        String loginType,
        Map<String, Object> extra,
        String createdAt,
        String updatedAt
    ) {
        public static UserResponse from(User u) {
            return new UserResponse(
                u.getId(),
                u.getEmail(),
                u.getName(),
                u.getType(),
                u.getPhone(),
                u.getAddress(),
                u.getImage(),
                u.getLoginType(),
                (u.getExtra() == null || u.getExtra().isEmpty()) ? null : u.getExtra(),
                FMT.format(u.getCreatedAt()),
                FMT.format(u.getUpdatedAt())
            );
        }

        public static UserResponse summary(User u) {
            // for list: exclude password/refreshToken/private (none stored) - same shape is fine
            return from(u);
        }
    }

    public record SignupResponse(int ok, UserResponse item) {}
    public record OkResponse(int ok) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ErrorResponse(int ok, String message, Map<String, Object> errors) {
        public static ErrorResponse of(String message) {
            return new ErrorResponse(0, message, null);
        }
        public static ErrorResponse of(String message, Map<String, Object> errors) {
            return new ErrorResponse(0, message, errors);
        }
    }

    public record TokenPair(String accessToken, String refreshToken) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LoginUserResponse(
        @JsonProperty("_id") Long id,
        String email,
        String name,
        String type,
        String loginType,
        String phone,
        String address,
        String image,
        Map<String, Object> extra,
        String createdAt,
        String updatedAt,
        int notifications,
        TokenPair token
    ) {
        public static LoginUserResponse from(User u, TokenPair token) {
            return new LoginUserResponse(
                u.getId(),
                u.getEmail(),
                u.getName(),
                u.getType(),
                u.getLoginType(),
                u.getPhone(),
                u.getAddress(),
                u.getImage(),
                (u.getExtra() == null || u.getExtra().isEmpty()) ? null : u.getExtra(),
                FMT.format(u.getCreatedAt()),
                FMT.format(u.getUpdatedAt()),
                0,
                token
            );
        }
    }

    public record LoginResponse(int ok, LoginUserResponse item) {}

    public record Pagination(int page, int limit, long total, int totalPages) {}

    public record UserListResponse(int ok, List<Map<String, Object>> item, Pagination pagination) {}

    public record UserDetailResponse(int ok, Map<String, Object> item) {}

    public static Map<String, Object> fullDetail(User u, Long myBookmarkId) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("_id", u.getId());
        m.put("email", u.getEmail());
        m.put("name", u.getName());
        m.put("phone", u.getPhone());
        m.put("address", u.getAddress());
        m.put("type", u.getType());
        m.put("loginType", u.getLoginType());
        m.put("image", u.getImage());
        m.put("createdAt", FMT.format(u.getCreatedAt()));
        m.put("updatedAt", FMT.format(u.getUpdatedAt()));
        if (u.getExtra() != null && !u.getExtra().isEmpty()) {
            m.put("extra", u.getExtra());
        }
        // counts (no related domains yet) - keep shape stable
        m.put("posts", 0);
        m.put("postViews", 0);
        Map<String, Object> bookmark = new LinkedHashMap<>();
        bookmark.put("products", 0);
        bookmark.put("users", 0);
        bookmark.put("posts", 0);
        m.put("bookmark", bookmark);
        Map<String, Object> bookmarkedBy = new LinkedHashMap<>();
        bookmarkedBy.put("users", 0);
        m.put("bookmarkedBy", bookmarkedBy);
        if (myBookmarkId != null) {
            m.put("myBookmarkId", myBookmarkId);
        }
        return m;
    }
}
