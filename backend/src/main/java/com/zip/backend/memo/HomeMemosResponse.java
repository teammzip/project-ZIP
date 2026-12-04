package com.zip.backend.memo;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** null은 자동 선택, 빈 배열은 표시할 메모 없음 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record HomeMemosResponse(List<String> ids) {}
