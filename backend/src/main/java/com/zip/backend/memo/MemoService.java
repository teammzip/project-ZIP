package com.zip.backend.memo;

import com.zip.backend.common.ApiException;
import com.zip.backend.common.Sql;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;
import static com.zip.backend.common.Text.CONTROL_EXCEPT_LINES;
import static com.zip.backend.common.Ids.ID;

/**
 * 메모장 · 홈 메모 위젯 (frontend/API.md 12장). 내 메모만 보고 고칠 수 있어요.
 * 글 메모는 body, 체크리스트는 items([{ text, done }]). 홈에 보일 메모는 최대 3개(user_settings.home_memo_ids, null = 자동).
 */
@Service
public class MemoService {
    static final List<String> COLORS = List.of("노랑", "분홍", "하늘", "초록", "보라", "흰색");
    static final int TITLE_MAX = 60;
    static final int BODY_MAX = 5_000;
    static final int ITEM_MAX = 100;
    static final int ITEMS_MAX = 200;
    static final int MEMOS_MAX = 1_000;
    static final int HOME_MAX = 3;
    static final Duration TRASH_RETENTION = Duration.ofDays(30);
    private static final Pattern LINE_CONTROL = Pattern.compile("\\p{Cntrl}");

    private final MemoRepository repository;
    private final JsonMapper json;
    private final Clock clock;

    public MemoService(MemoRepository repository, JsonMapper json, Clock clock) {
        this.repository = repository;
        this.json = json;
        this.clock = clock;
    }

    public record Item(String text, Boolean done) {}
    /** 만들 때는 빈 칸이 기본값, 고칠 때는 보낸 칸만 바뀜 (null = 그대로) */
    public record MemoInput(String title, String body, String color, Boolean pinned, Boolean checklist, List<Item> items, String folderId, Boolean complete, Boolean trashed) {
        public MemoInput(String title, String body, String color, Boolean pinned, Boolean checklist, List<Item> items, String folderId, Boolean complete) {
            this(title, body, color, pinned, checklist, items, folderId, complete, null);
        }
        public MemoInput(String title, String body, String color, Boolean pinned, Boolean checklist, List<Item> items, String folderId) { this(title,body,color,pinned,checklist,items,folderId,null); }
        public MemoInput(String title, String body, String color, Boolean pinned, Boolean checklist, List<Item> items) { this(title,body,color,pinned,checklist,items,null); }

        boolean hasEdits() {
            return title != null || body != null || color != null || pinned != null || checklist != null
                || items != null || folderId != null || Boolean.TRUE.equals(complete);
        }
    }
    public record HomeInput(List<String> ids) {}
    public record FolderInput(String name) {}

    public List<MemoRepository.Folder> folders(long userId) { return repository.folders(userId); }

    @Transactional
    public MemoRepository.Folder saveFolder(long userId, String folderId, FolderInput input) {
        repository.lockUser(userId);
        String name = input == null || input.name() == null ? "" : input.name().strip();
        if (name.isEmpty() || name.length() > 40 || LINE_CONTROL.matcher(name).find()) throw new ApiException(400, "폴더 이름은 1~40자 한 줄로 입력해 주세요.");
        try {
            if (folderId == null) {
                if (repository.folders(userId).size() >= 100) throw new ApiException(400, "폴더는 100개까지 만들 수 있어요.");
                return new MemoRepository.Folder(Long.toString(repository.addFolder(userId, name)), name);
            }
            if (repository.renameFolder(userId, idOr400(folderId), name) == 0) throw new ApiException(404, "폴더를 찾을 수 없어요.");
            return new MemoRepository.Folder(folderId, name);
        } catch (DataIntegrityViolationException error) {
            // JDBC and Hibernate can translate the unique-key violation to different Spring exceptions.
            if (!(error instanceof DuplicateKeyException)
                && !(error.getMostSpecificCause() instanceof SQLException sql
                    && ("23505".equals(sql.getSQLState()) || sql.getErrorCode() == 1062))) throw error;
            throw new ApiException(409, "같은 이름의 폴더가 있어요.");
        }
    }

    @Transactional
    public void deleteFolder(long userId, String folderId) {
        repository.lockUser(userId);
        if (repository.deleteFolder(userId, idOr400(folderId)) == 0) throw new ApiException(404, "폴더를 찾을 수 없어요.");
    }

    // The version and rows must come from the same database snapshot, even when a save commits between reads.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<MemoResponse> list(long userId, String q, boolean includeTrash, Predicate<String> notModified) {
        var keyword = q == null || q.isBlank() ? null : q.strip();
        if (keyword != null && keyword.length() > 40) throw new ApiException(400, "검색어는 40자 이내로 입력해 주세요.");
        var cutoff = includeTrash ? clock.instant().minus(TRASH_RETENTION) : null;
        String scope = includeTrash ? "trash:" + repository.expiredTrashCount(userId, cutoff) + ":" : "active:";
        var tag = MemoListVersion.tag(userId, scope + Objects.toString(keyword, ""), repository.listVersion(userId));
        if (notModified.test(tag)) return null;
        return repository.list(userId, keyword == null ? null : Sql.likeContains(keyword), cutoff).stream().map(this::memo).toList();
    }

    public MemoResponse read(long userId, String memoId) {
        return memo(repository.find(userId, id(memoId)).filter(row -> row.trashedAt() == null).orElseThrow(MemoService::notFound));
    }

    @Transactional
    public MemoResponse createBillMemo(long userId, long billId, YearMonth month, String billName, MemoInput input) {
        var created = create(userId, input);
        repository.linkBill(userId, id(created.id()), billId + ":" + month, "고정 지출 · " + month + " · " + billName);
        return read(userId, created.id());
    }

    @Transactional
    public MemoResponse create(long userId, MemoInput input) {
        repository.lockUser(userId);
        validateFolder(userId, input);
        if (repository.count(userId) >= MEMOS_MAX) throw new ApiException(400, "휴지통을 포함해 메모는 " + MEMOS_MAX + "개까지 보관할 수 있어요.");
        var now = clock.instant().truncatedTo(ChronoUnit.SECONDS);
        var empty = new MemoRepository.MemoRow(0, "", "", "노랑", false, false, "[]", now, now);
        long id = repository.insert(userId, apply(empty, input == null ? new MemoInput(null, null, null, null, null, null) : input));
        return memo(repository.find(userId, id).orElseThrow());
    }

    @Transactional
    public MemoResponse update(long userId, String memoId, MemoInput input) {
        repository.lockUser(userId);
        var before = repository.find(userId, id(memoId)).orElseThrow(MemoService::notFound);
        if (input == null) throw new ApiException(400, "바꿀 내용을 보내 주세요.");
        var now = clock.instant();
        if (before.trashedAt() != null) {
            if (!before.trashedAt().isAfter(now.minus(TRASH_RETENTION))) throw notFound();
            if (input.trashed() == null || (input.hasEdits() && !Boolean.TRUE.equals(input.trashed()))) throw notFound();
            if (Boolean.TRUE.equals(input.trashed())) return memo(before);
        }
        now = now.truncatedTo(ChronoUnit.SECONDS);
        if (input.hasEdits() || input.trashed() == null) {
            validateFolder(userId, input);
            var after = apply(before, input);
            repository.update(userId, new MemoRepository.MemoRow(after.id(), after.title(), after.body(), after.color(), after.pinned(), after.checklist(),
                after.items(), after.createdAt(), now, before.ledgerContext(), after.folderId()), Boolean.TRUE.equals(input.complete()));
        }
        if (input.trashed() != null) repository.setTrashed(userId, before.id(), input.trashed() ? now : null);
        return memo(repository.find(userId, before.id()).orElseThrow());
    }

    @Transactional
    public void delete(long userId, String memoId, boolean trashed) {
        repository.lockUser(userId);
        if (repository.delete(userId, id(memoId), trashed) == 0) throw notFound();
    }

    @Transactional
    public int purgeExpiredTrash(Instant now) {
        var cutoff = now.minus(TRASH_RETENTION);
        int deleted = 0;
        for (long userId : repository.expiredTrashOwners(cutoff)) {
            repository.lockUser(userId);
            deleted += repository.purgeExpiredTrash(userId, cutoff);
        }
        return deleted;
    }

    /** 홈 메모: { ids: [...] } 또는 { ids: null } = 자동. 지운 메모는 빼고 돌려줘요 */
    public HomeMemosResponse homeMemos(long userId) {
        var saved = repository.homeMemoIds(userId).map(this::parseIds);
        if (saved.isEmpty()) return new HomeMemosResponse(null);
        var owned = repository.ownedIds(userId, saved.get());
        return new HomeMemosResponse(saved.get().stream().filter(owned::contains).map(String::valueOf).toList());
    }

    @Transactional
    public HomeMemosResponse saveHomeMemos(long userId, HomeInput input) {
        repository.lockUser(userId); // 두 기기가 처음 동시에 저장해도 설정 행은 하나
        if (input == null || input.ids() == null) {
            repository.saveHomeMemoIds(userId, null);
            return new HomeMemosResponse(null);
        }
        if (input.ids().size() > HOME_MAX) throw new ApiException(400, "홈에는 메모를 " + HOME_MAX + "개까지 보여 줄 수 있어요.");
        var ids = new LinkedHashSet<Long>();
        for (var value : input.ids()) ids.add(idOr400(value));
        if (ids.size() != input.ids().size()) throw new ApiException(400, "같은 메모를 두 번 고를 수 없어요.");
        var list = List.copyOf(ids);
        if (repository.ownedIds(userId, list).size() != list.size()) throw new ApiException(400, "내 메모만 홈에 보여 줄 수 있어요.");
        var savedIds = list.stream().map(String::valueOf).toList();
        repository.saveHomeMemoIds(userId, json.writeValueAsString(savedIds));
        return new HomeMemosResponse(savedIds);
    }

    /** 보낸 칸만 검사해서 바꿈 */
    private MemoRepository.MemoRow apply(MemoRepository.MemoRow m, MemoInput in) {
        var title = m.title();
        if (in.title() != null) {
            title = in.title();
            if (title.length() > TITLE_MAX || LINE_CONTROL.matcher(title).find()) throw new ApiException(400, "제목은 " + TITLE_MAX + "자 이내 한 줄로 입력해 주세요.");
        }
        var body = m.body();
        if (in.body() != null) {
            body = in.body();
            if (body.length() > BODY_MAX || CONTROL_EXCEPT_LINES.matcher(body).find()) throw new ApiException(400, "메모는 " + String.format("%,d", BODY_MAX) + "자 이내로 입력해 주세요.");
        }
        var color = m.color();
        if (in.color() != null) {
            color = in.color();
            if (!COLORS.contains(color)) throw new ApiException(400, "색은 " + String.join(" · ", COLORS) + " 중 하나예요.");
        }
        var items = m.items();
        if (in.items() != null) {
            if (in.items().size() > ITEMS_MAX) throw new ApiException(400, "체크 항목은 " + ITEMS_MAX + "개까지예요.");
            var clean = new ArrayList<Map<String, Object>>();
            for (var item : in.items()) {
                if (item == null || item.text() == null || item.text().length() > ITEM_MAX || LINE_CONTROL.matcher(item.text()).find()) {
                    throw new ApiException(400, "체크 항목은 한 줄 " + ITEM_MAX + "자 이내로 입력해 주세요.");
                }
                var row = new LinkedHashMap<String, Object>();
                row.put("text", item.text());
                row.put("done", Boolean.TRUE.equals(item.done()));
                clean.add(row);
            }
            items = json.writeValueAsString(clean);
        }
        return new MemoRepository.MemoRow(m.id(), title, body, color, in.pinned() == null ? m.pinned() : in.pinned(),
            in.checklist() == null ? m.checklist() : in.checklist(), items, m.createdAt(), m.updatedAt(), m.ledgerContext(),
            in.folderId() == null ? m.folderId() : in.folderId().isEmpty() ? null : idOr400(in.folderId()));
    }

    private void validateFolder(long userId, MemoInput input) {
        if (input != null && input.folderId() != null && !input.folderId().isEmpty()
            && !repository.ownsFolder(userId, idOr400(input.folderId()))) throw new ApiException(400, "내 폴더를 선택해 주세요.");
    }

    private List<Long> parseIds(String text) {
        try {
            List<String> raw = json.readValue(text, new TypeReference<List<String>>() {});
            return raw.stream().filter(v -> v != null && ID.matcher(v).matches()).map(Long::parseLong).toList();
        } catch (RuntimeException broken) {
            return List.of(); // 잘못 저장된 값이면 없는 것으로
        }
    }

    private static long id(String value) {
        if (value == null || !ID.matcher(value).matches()) throw notFound();
        return Long.parseLong(value);
    }

    private static long idOr400(String value) {
        if (value == null || !ID.matcher(value).matches()) throw new ApiException(400, "메모 번호를 확인해 주세요.");
        return Long.parseLong(value);
    }

    private static ApiException notFound() {
        return new ApiException(404, "메모를 찾을 수 없어요.");
    }

    private MemoResponse memo(MemoRepository.MemoRow m) {
        // 기존 체크리스트 JSON에 저장된 항목 속성을 그대로 반환합니다.
        var items = json.readValue(m.items() == null ? "[]" : m.items(), new TypeReference<List<Map<String, Object>>>() {});
        return new MemoResponse(
            Long.toString(m.id()),
            m.title(),
            m.body(),
            m.color(),
            m.pinned(),
            m.checklist(),
            items,
            m.createdAt().toString(),
            m.updatedAt().toString(),
            m.ledgerContext(),
            m.draft(),
            m.folderId() == null ? null : Long.toString(m.folderId()),
            m.trashedAt() == null ? null : m.trashedAt().toString()
        );
    }
}
