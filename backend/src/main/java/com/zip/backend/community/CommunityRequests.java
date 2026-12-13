package com.zip.backend.community;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;
import java.util.Map;

/** 커뮤니티 요청 본문 (frontend/API.md 7장). 검사는 CommunityService 에서 */
public final class CommunityRequests {
    private CommunityRequests() {}

    /** category: FREE · TIP · QUESTION · TOWN, attachmentIds: POST /api/files 로 올린 내 파일 id (순서 = 표시 순서) */
    public record PostInput(String category, String title, String body, List<String> attachmentIds) {}

    /** parentId: 답글이면 단 댓글 번호 (답글의 답글은 같은 묶음의 맨 위 댓글로) */
    public record CommentCreate(String body, String parentId) {}

    @JsonIgnoreProperties("parentId")
    public record CommentUpdate(String body) {}

    /** targetType: POST · COMMENT, reason: ABUSE · FALSE_INFO · PRIVACY · AD_ILLEGAL · COPYRIGHT · OTHER (기타는 detail 필수) */
    public record ReportInput(String targetType, String targetId, String reason, String detail) {}

    public record SearchTermInput(String term) {
        // 기존 요청의 스칼라 변환과 추가 필드의 JSON 형식 검사를 유지한다.
        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        public static SearchTermInput fromJson(Map<String, String> fields) {
            return new SearchTermInput(fields.get("term"));
        }
    }
}
