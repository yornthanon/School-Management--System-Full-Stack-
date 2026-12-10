package com.school.user.dto.response;

import com.school.user.entity.User;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserDTO {

    private Long id;
    private String username;
    private String email;
    private String role;
    private Boolean active;
    private String fullName;
    private String createdAt;

    public UserDTO(Long id, String username, String email, String role, Boolean active, String fullName) {
        this.id = id;
        this.username = username;
        this.email = email;
        this.role = role;
        this.active = active;
        this.fullName = fullName;
    }

    public static UserDTO fromEntity(User user) {
        return new UserDTO(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getRole().name(),
                user.getActive(),
                user.getFullName(),
                user.getCreatedAt() != null ? user.getCreatedAt().toString() : null
        );
    }
}
