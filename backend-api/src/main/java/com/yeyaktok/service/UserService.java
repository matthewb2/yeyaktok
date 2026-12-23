package com.yeyaktalk.service;

import com.yeyaktalk.domain.User;
import com.yeyaktalk.dto.UserDtos;
import com.yeyaktalk.dto.UserDtos.*;
import com.yeyaktalk.repository.UserRepository;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.regex.Pattern;

@Service
public class UserService {
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final Set<String> ALLOWED_TYPES = Set.of("customer", "provider", "admin");

    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public UserService(UserRepository userRepository, JwtService jwtService) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
    }

    @Transactional
    public UserResponse signup(SignupRequest req) {
        validateSignup(req);

        if (userRepository.existsByEmail(req.email().trim().toLowerCase())) {
            throw new ApiException(HttpStatus.CONFLICT, "이미 등록된 리소스입니다.");
        }

        String encoded = passwordEncoder.encode(req.password());
        String type = req.type().trim().toLowerCase();
        if (!Set.of("customer", "provider").contains(type)) {
            // signup allows customer/provider; admin reserved
            throw fieldError("type", req.type(), "회원 구분은 customer 또는 provider 여야 합니다.");
        }

        User user = new User(
            req.email().trim().toLowerCase(),
            encoded,
            req.name().trim(),
            trimToNull(req.phone()),
            trimToNull(req.address()),
            type,
            trimToNull(req.image()),
            "email",
            req.extra()
        );
        User saved = userRepository.save(user);
        return UserResponse.from(saved);
    }

    @Transactional
    public UserResponse signupOAuth(OAuthSignupRequest req) {
        Map<String, Object> errors = new LinkedHashMap<>();
        if (req.type() == null || req.type().isBlank()) {
            errors.put("type", field("type", req.type(), "회원 구분은 필수입니다."));
        } else if (!Set.of("customer", "provider").contains(req.type().trim().toLowerCase())) {
            errors.put("type", field("type", req.type(), "회원 구분은 customer 또는 provider 여야 합니다."));
        }
        if (req.loginType() == null || req.loginType().isBlank()) {
            errors.put("loginType", field("loginType", req.loginType(), "loginType은 필수입니다."));
        }
        String providerAccountId = extractProviderAccountId(req.extra());
        if (providerAccountId == null) {
            errors.put("extra.providerAccountId", field("extra.providerAccountId", null, "providerAccountId는 필수입니다."));
        }
        if (req.email() != null && !req.email().isBlank() && !EMAIL_PATTERN.matcher(req.email().trim()).matches()) {
            errors.put("email", field("email", req.email(), "이메일 형식에 맞지 않습니다."));
        }
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "잘못된 입력값이 있습니다.", errors);
        }

        if (providerAccountId != null && userRepository.findByProviderAccountId(providerAccountId).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "이미 등록된 리소스입니다.");
        }

        String email = trimToNull(req.email());
        if (email != null) {
            email = email.toLowerCase();
            if (userRepository.existsByEmail(email)) {
                throw new ApiException(HttpStatus.CONFLICT, "이미 등록된 리소스입니다.");
            }
        } else {
            // OAuth users may not have email; create a synthetic unique placeholder
            email = req.loginType().trim().toLowerCase() + "_" + providerAccountId + "@oauth.local";
            if (userRepository.existsByEmail(email)) {
                throw new ApiException(HttpStatus.CONFLICT, "이미 등록된 리소스입니다.");
            }
        }

        String name = trimToNull(req.name());
        if (name == null) name = req.loginType().trim() + "_user";

        User user = new User(
            email,
            null,
            name,
            null,
            null,
            req.type().trim().toLowerCase(),
            trimToNull(req.image()),
            req.loginType().trim().toLowerCase(),
            req.extra()
        );
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest req, String expiresIn) {
        if (req.email() == null || req.email().isBlank() || req.password() == null || req.password().isBlank()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "아이디와 패스워드를 확인하시기 바랍니다.");
        }
        User user = userRepository.findByEmail(req.email().trim().toLowerCase())
            .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "아이디와 패스워드를 확인하시기 바랍니다."));

        if (user.getPassword() == null || !passwordEncoder.matches(req.password(), user.getPassword())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "아이디와 패스워드를 확인하시기 바랍니다.");
        }

        TokenPair token = issueTokens(user, expiresIn);
        return new LoginResponse(1, LoginUserResponse.from(user, token));
    }

    @Transactional(readOnly = true)
    public LoginResponse loginWith(LoginWithRequest req, String expiresIn) {
        if (req.providerAccountId() == null || req.providerAccountId().isBlank()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "잘못된 입력값이 있습니다.",
                Map.of("providerAccountId", field("providerAccountId", req.providerAccountId(), "providerAccountId는 필수입니다.")));
        }
        User user = userRepository.findByProviderAccountId(req.providerAccountId().trim())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "지정한 회원을 찾을 수 없습니다."));
        TokenPair token = issueTokens(user, expiresIn);
        return new LoginResponse(1, LoginUserResponse.from(user, token));
    }

    @Transactional(readOnly = true)
    public UserListResponse list(Long id, String email, String name, String phone, String type,
                                 String address, String custom, Integer page, Integer limit, String sort) {
        int p = (page == null || page < 1) ? 1 : page;
        int l = (limit == null || limit < 0) ? 0 : limit;
        Sort s = parseSort(sort);

        Specification<User> spec = (root, query, cb) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();
            if (id != null) predicates.add(cb.equal(root.get("id"), id));
            if (email != null && !email.isBlank()) predicates.add(cb.equal(root.get("email"), email.trim().toLowerCase()));
            if (name != null && !name.isBlank()) predicates.add(cb.equal(root.get("name"), name.trim()));
            if (phone != null && !phone.isBlank()) predicates.add(cb.equal(root.get("phone"), phone.trim()));
            if (type != null && !type.isBlank()) predicates.add(cb.equal(root.get("type"), type.trim().toLowerCase()));
            if (address != null && !address.isBlank()) predicates.add(cb.like(root.get("address"), "%" + address.trim() + "%"));
            // 'custom' (mongo-style) is not fully supported; best-effort: ignore when unparsable.
            return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };

        List<User> all;
        long total;
        int totalPages;
        if (l == 0) {
            all = userRepository.findAll(spec, s);
            total = all.size();
            totalPages = 1;
        } else {
            Page<User> result = userRepository.findAll(spec, PageRequest.of(p - 1, l, s));
            all = result.getContent();
            total = result.getTotalElements();
            totalPages = Math.max(1, result.getTotalPages());
        }

        List<Map<String, Object>> items = all.stream().map(u -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("_id", u.getId());
            m.put("email", u.getEmail());
            m.put("name", u.getName());
            m.put("phone", u.getPhone());
            m.put("address", u.getAddress());
            m.put("type", u.getType());
            m.put("loginType", u.getLoginType());
            m.put("image", u.getImage());
            m.put("createdAt", UserDtos.FMT.format(u.getCreatedAt()));
            m.put("updatedAt", UserDtos.FMT.format(u.getUpdatedAt()));
            if (u.getExtra() != null && !u.getExtra().isEmpty()) {
                m.put("extra", u.getExtra());
            }
            m.put("posts", 0);
            m.put("bookmarkedBy", Map.of("users", 0));
            m.put("postViews", 0);
            return m;
        }).toList();
        return new UserListResponse(1, items, new Pagination(p, l, total, totalPages));
    }

    @Transactional(readOnly = true)
    public void checkEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "잘못된 입력값이 있습니다.",
                Map.of("email", field("email", email, "이메일은 필수입니다.")));
        }
        if (userRepository.existsByEmail(email.trim().toLowerCase())) {
            throw new ApiException(HttpStatus.CONFLICT, "이미 등록된 리소스입니다.");
        }
    }

    @Transactional(readOnly = true)
    public void checkName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "잘못된 입력값이 있습니다.",
                Map.of("name", field("name", name, "이름은 필수입니다.")));
        }
        if (userRepository.existsByName(name.trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "이미 등록된 리소스입니다.");
        }
    }

    @Transactional(readOnly = true)
    public User getById(Long id) {
        return userRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "/users/" + id + " 리소스를 찾을 수 없습니다."));
    }

    public Map<String, Object> getSingleAttribute(Long id, String attrPath) {
        User user = getById(id);
        Object value = resolveAttribute(user, attrPath);
        if (value == null && !hasAttributePath(user, attrPath)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "/users/" + id + "/" + attrPath + " 리소스를 찾을 수 없습니다.");
        }
        Map<String, Object> item = new LinkedHashMap<>();
        // put the leaf key
        String leaf = attrPath;
        if (leaf.contains("/")) {
            String[] parts = leaf.split("/");
            leaf = parts[parts.length - 1];
        }
        item.put(leaf, value);
        return item;
    }

    private boolean hasAttributePath(User user, String attrPath) {
        // check known top-level paths
        Set<String> known = Set.of("name", "email", "phone", "address", "type", "image", "loginType", "extra", "createdAt", "updatedAt", "_id");
        String root = attrPath.contains("/") ? attrPath.split("/")[0] : attrPath;
        if (known.contains(root)) return true;
        // check extra nested
        if (user.getExtra() != null && attrPath.startsWith("extra/")) {
            String[] parts = attrPath.split("/");
            Object cur = user.getExtra();
            for (int i = 1; i < parts.length; i++) {
                if (!(cur instanceof Map<?, ?> m)) return false;
                if (!m.containsKey(parts[i])) return false;
                cur = m.get(parts[i]);
            }
            return true;
        }
        return false;
    }

    private Object resolveAttribute(User user, String attrPath) {
        String[] parts = attrPath.split("/");
        String root = parts[0];
        Object value = switch (root) {
            case "_id" -> user.getId();
            case "email" -> user.getEmail();
            case "name" -> user.getName();
            case "phone" -> user.getPhone();
            case "address" -> user.getAddress();
            case "type" -> user.getType();
            case "image" -> user.getImage();
            case "loginType" -> user.getLoginType();
            case "createdAt" -> UserDtos.FMT.format(user.getCreatedAt());
            case "updatedAt" -> UserDtos.FMT.format(user.getUpdatedAt());
            case "extra" -> user.getExtra();
            default -> null;
        };
        if (parts.length == 1) return value;
        Object cur = value;
        for (int i = 1; i < parts.length; i++) {
            if (cur instanceof Map<?, ?> m) {
                cur = m.get(parts[i]);
            } else {
                return null;
            }
        }
        return cur;
    }

    private void validateSignup(SignupRequest req) {
        Map<String, Object> errors = new LinkedHashMap<>();
        if (req.email() == null || req.email().isBlank()) {
            errors.put("email", field("email", req.email(), "이메일은 필수입니다."));
        } else if (!EMAIL_PATTERN.matcher(req.email().trim()).matches()) {
            errors.put("email", field("email", req.email(), "이메일 형식에 맞지 않습니다."));
        }

        if (req.password() == null || req.password().isBlank()) {
            errors.put("password", field("password", req.password(), "비밀번호는 필수입니다."));
        } else if (req.password().length() < 8) {
            errors.put("password", field("password", req.password(), "비밀번호는 8자 이상이어야 합니다."));
        }

        if (req.name() == null || req.name().isBlank()) {
            errors.put("name", field("name", req.name(), "이름은 필수입니다."));
        }

        if (req.type() == null || req.type().isBlank()) {
            errors.put("type", field("type", req.type(), "회원 구분은 필수입니다."));
        } else if (!Set.of("customer", "provider").contains(req.type().trim().toLowerCase())) {
            errors.put("type", field("type", req.type(), "회원 구분은 customer 또는 provider 여야 합니다."));
        }

        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "잘못된 입력값이 있습니다.", errors);
        }
    }

    private TokenPair issueTokens(User user, String expiresIn) {
        String access = jwtService.createAccessToken(user.getId(), user.getType(), expiresIn);
        String refresh = jwtService.createRefreshToken(user.getId(), expiresIn);
        return new TokenPair(access, refresh);
    }

    private static Map<String, Object> field(String field, Object value, String msg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", "field");
        m.put("value", value);
        m.put("msg", msg);
        m.put("location", "body");
        return m;
    }

    private static ApiException fieldError(String name, Object value, String msg) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "잘못된 입력값이 있습니다.",
            Map.of(name, field(name, value, msg)));
    }

    private static String trimToNull(String v) {
        if (v == null) return null;
        String t = v.trim();
        return t.isEmpty() ? null : t;
    }

    private static String extractProviderAccountId(Map<String, Object> extra) {
        if (extra == null) return null;
        Object v = extra.get("providerAccountId");
        if (v == null) return null;
        String s = String.valueOf(v).trim();
        return s.isEmpty() ? null : s;
    }

    private static Sort parseSort(String sort) {
        // default {'_id': -1}
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Order.desc("id"));
        }
        String s = sort.trim();
        // very small parser for patterns like {"createdAt": 1} or {'_id': -1}
        String cleaned = s.replace("'", "\"").replaceAll("[{}\\s\"]", "");
        // cleaned like createdAt:1 or _id:-1
        if (cleaned.isEmpty()) return Sort.by(Sort.Order.desc("id"));
        String[] parts = cleaned.split(":");
        if (parts.length != 2) return Sort.by(Sort.Order.desc("id"));
        String field = parts[0].trim();
        String dir = parts[1].trim();
        String prop = switch (field) {
            case "_id" -> "id";
            case "createdAt" -> "createdAt";
            case "updatedAt" -> "updatedAt";
            case "name" -> "name";
            case "email" -> "email";
            case "type" -> "type";
            default -> "id";
        };
        boolean asc = "1".equals(dir) || "asc".equalsIgnoreCase(dir);
        return asc ? Sort.by(Sort.Order.asc(prop)) : Sort.by(Sort.Order.desc(prop));
    }
}
