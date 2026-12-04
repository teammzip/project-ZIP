package com.zip.backend.region;

public record RegionVerificationResponse(Region region, String dong, String verifiedAt, String expiresAt) {
    public record Region(String id, String name, String fullName) {}
}
