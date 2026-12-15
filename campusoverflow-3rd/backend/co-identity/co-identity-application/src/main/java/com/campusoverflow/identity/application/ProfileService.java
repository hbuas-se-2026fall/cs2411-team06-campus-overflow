package com.campusoverflow.identity.application;

import com.campusoverflow.identity.domain.User;
import com.campusoverflow.identity.domain.UserRepository;
import com.campusoverflow.shared.audit.AuditTrail;
import com.campusoverflow.shared.domain.NotFoundException;
import com.campusoverflow.shared.security.Actor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 用例：当前登录用户自助更新个人资料（学院 / 班级）。 */
@Service
public class ProfileService {

    private final UserRepository users;
    private final AuditTrail audit;

    public ProfileService(UserRepository users, AuditTrail audit) {
        this.users = users;
        this.audit = audit;
    }

    @Transactional
    public void updateProfile(Actor actor, String college, String className) {
        User user = users.findById(actor.userId())
                .orElseThrow(() -> new NotFoundException("ID-4001", "用户不存在"));
        user.updateProfile(college, className);
        users.save(user);
        audit.record("PROFILE_UPDATED", user.id(), "USER", String.valueOf(user.id()), null);
    }
}
