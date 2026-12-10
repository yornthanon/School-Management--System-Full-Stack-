package com.school.auth.service;

import com.school.common.exceptions.BusinessException;
import com.school.common.enums.Role;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.Optional;

public interface AuthService {

    User authenticate(String identifier, String password);

    String login(String identifier, String password);

    boolean needsAdminSetup();

    User setupInitialAdmin(String username, String email, String password, String fullName);

    User registerAdmin(String username, String email, String password);

    User registerStudent(String username, String email, String password, String fullName);

    Optional<User> findByUsername(String username);
}
