package com.school.user.service;

import com.school.common.enums.Role;
import com.school.user.entity.User;

import java.util.List;
import java.util.Optional;

public interface UserService {

    List<User> findAll();

    Optional<User> findById(Long id);

    User getByUsername(String username);

    User createFromRequest(com.school.user.dto.request.CreateUserRequest req);

    User create(User user);

    User update(Long id, String fullName, String email, Role role, Boolean active);

    User updateProfile(String username, String fullName, String email);

    void changeOwnPassword(String username, String currentPassword, String newPassword);

    void adminResetPassword(Long id, String newPassword);

    void delete(Long id);
}
