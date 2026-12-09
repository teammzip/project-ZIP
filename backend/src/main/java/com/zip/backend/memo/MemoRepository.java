package com.zip.backend.memo;

import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

/** 메모 (memos) · 홈 메모 순서 (user_settings.home_memo_ids). JSON 칸은 JSON 글자로 넣고 읽어요. frontend/API.md 12장 */
@Repository
public class MemoRepository {
    private final JdbcTemplate jdbc;
    private final MemoFolderRepository folders;

    public MemoRepository(JdbcTemplate jdbc, MemoFolderRepository folders) {
        this.jdbc = jdbc;
        this.folders = folders;
    }

    public record Folder(String id, String name) {}

    public List<Folder> folders(long userId) {
        return folders.findByUserIdOrderByIdAsc(userId).stream()
            .map(folder -> new Folder(Long.toString(folder.id()), folder.name())).toList();
    }

    public boolean ownsFolder(long userId, long id) {
        return folders.existsByIdAndUserId(id, userId);
    }

    public long addFolder(long userId, String name) {
        return folders.saveAndFlush(new MemoFolder(userId, name)).id();
    }

    public int renameFolder(long userId, long id, String name) {
        return folders.rename(userId, id, name);
    }

    public int deleteFolder(long userId, long id) {
        if (!ownsFolder(userId, id)) return 0;
        int moved = jdbc.update("UPDATE memos SET folder_id = NULL WHERE user_id = ? AND folder_id = ?", userId, id);
        if (moved != 0) MemoListVersion.advance(jdbc, userId);
        return folders.deleteOwned(userId, id);
    }

    /** items: JSON 배열 글자 */
    public record MemoRow(long id, String title, String body, String color, boolean pinned, boolean checklist, String items,
        Instant createdAt, Instant updatedAt, String ledgerContext, Long folderId, boolean draft, Instant trashedAt) {
        public MemoRow(long id,String title,String body,String color,boolean pinned,boolean checklist,String items,Instant createdAt,Instant updatedAt,String ledgerContext,Long folderId) { this(id,title,body,color,pinned,checklist,items,createdAt,updatedAt,ledgerContext,folderId,false,null); }
        public MemoRow(long id,String title,String body,String color,boolean pinned,boolean checklist,String items,Instant createdAt,Instant updatedAt) { this(id,title,body,color,pinned,checklist,items,createdAt,updatedAt,null,null); }
    }

    private static final String SELECT = "SELECT id, title, body, color, is_pinned, is_checklist, items, created_at, updated_at, ledger_label, folder_id, ledger_key, trashed_at FROM memos";

    private static MemoRow row(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        var trashedAt = rs.getTimestamp("trashed_at");
        return new MemoRow(rs.getLong("id"), rs.getString("title"), rs.getString("body"), rs.getString("color"),
            rs.getBoolean("is_pinned"), rs.getBoolean("is_checklist"), rs.getString("items"),
            rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant(), rs.getString("ledger_label"),
            rs.getObject("folder_id", Long.class), Objects.toString(rs.getString("ledger_key"), "").startsWith("draft:"),
            trashedAt == null ? null : trashedAt.toInstant());
    }

    public String listVersion(long userId) {
        return jdbc.queryForList("SELECT version FROM memo_list_versions WHERE user_id = ?", String.class, userId)
            .stream().findFirst().orElse("");
    }

    /** 내 메모: 고정 먼저, 그다음 최근 수정 순. keyword 가 있으면 제목 · 글에서 찾음 */
    public List<MemoRow> list(long userId, String likeKeyword, Instant trashCutoff) {
        String select = SELECT + " WHERE user_id = ? AND (trashed_at IS NULL" + (trashCutoff == null ? ")" : " OR trashed_at > ?)");
        String order = " ORDER BY is_pinned DESC, updated_at DESC, id DESC";
        var args = new java.util.ArrayList<Object>(List.of(userId));
        if (trashCutoff != null) args.add(Timestamp.from(trashCutoff));
        if (likeKeyword != null) {
            select += " AND (title LIKE ? ESCAPE '!' OR body LIKE ? ESCAPE '!')";
            args.add(likeKeyword);
            args.add(likeKeyword);
        }
        return jdbc.query(select + order, MemoRepository::row, args.toArray());
    }

    int expiredTrashCount(long userId, Instant cutoff) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM memos WHERE user_id = ? AND trashed_at <= ?",
            Integer.class, userId, Timestamp.from(cutoff));
    }

    List<Long> expiredTrashOwners(Instant cutoff) {
        return jdbc.queryForList("SELECT DISTINCT user_id FROM memos WHERE trashed_at <= ? ORDER BY user_id", Long.class, Timestamp.from(cutoff));
    }

    int purgeExpiredTrash(long userId, Instant cutoff) {
        int deleted = jdbc.update("DELETE FROM memos WHERE user_id = ? AND trashed_at <= ?", userId, Timestamp.from(cutoff));
        if (deleted != 0) MemoListVersion.advance(jdbc, userId);
        return deleted;
    }

    public Optional<MemoRow> find(long userId, long id) {
        return jdbc.query(SELECT + " WHERE id = ? AND user_id = ?", MemoRepository::row, id, userId).stream().findFirst();
    }

    public int count(long userId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM memos WHERE user_id = ?", Integer.class, userId);
    }

    public long insert(long userId, MemoRow m) {
        var keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var ps = connection.prepareStatement("""
                INSERT INTO memos (user_id, title, body, color, is_pinned, is_checklist, items, created_at, updated_at, folder_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""", new String[] {"id"});
            ps.setLong(1, userId); ps.setString(2, m.title()); ps.setString(3, m.body()); ps.setString(4, m.color());
            ps.setBoolean(5, m.pinned()); ps.setBoolean(6, m.checklist()); ps.setString(7, m.items());
            ps.setTimestamp(8, Timestamp.from(m.createdAt())); ps.setTimestamp(9, Timestamp.from(m.updatedAt()));
            ps.setObject(10, m.folderId());
            return ps;
        }, keys);
        long id = keys.getKey().longValue();
        MemoListVersion.advance(jdbc, userId);
        return id;
    }

    long insertLedgerDraft(long userId, String source, String key, String title, String label, Long folderId, Instant createdAt) {
        var keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement("""
                INSERT INTO memos (user_id, title, body, color, is_pinned, is_checklist, items,
                    created_at, updated_at, ledger_source, ledger_key, ledger_label, folder_id)
                VALUES (?, ?, '', '노랑', FALSE, FALSE, '[]', ?, ?, ?, ?, ?, ?)""", new String[] {"id"});
            var timestamp = Timestamp.from(createdAt);
            statement.setLong(1, userId);
            statement.setString(2, title);
            statement.setTimestamp(3, timestamp);
            statement.setTimestamp(4, timestamp);
            statement.setString(5, source);
            statement.setString(6, key);
            statement.setString(7, label);
            statement.setObject(8, folderId, Types.BIGINT);
            return statement;
        }, keys);
        long id = Objects.requireNonNull(keys.getKey(), "메모 초안 생성 키를 받지 못했습니다.").longValue();
        MemoListVersion.advance(jdbc, userId);
        return id;
    }

    public void update(long userId, MemoRow m, boolean completeDraft) {
        jdbc.update("""
            UPDATE memos SET title = ?, body = ?, color = ?, is_pinned = ?, is_checklist = ?, items = ?, updated_at = ?, folder_id = ?
            WHERE id = ? AND user_id = ?""",
            m.title(), m.body(), m.color(), m.pinned(), m.checklist(), m.items(), Timestamp.from(m.updatedAt()), m.folderId(), m.id(), userId);
        if (completeDraft) {
            jdbc.update("UPDATE memos SET ledger_key = CONCAT('saved:', SUBSTRING(ledger_key, 7)) WHERE id = ? AND user_id = ? AND ledger_key LIKE 'draft:%'",
                m.id(), userId);
        }
        MemoListVersion.advance(jdbc, userId);
    }

    public int delete(long userId, long id, boolean trashed) {
        int deleted = jdbc.update("DELETE FROM memos WHERE id = ? AND user_id = ? AND trashed_at IS " + (trashed ? "NOT NULL" : "NULL"), id, userId);
        if (deleted != 0) MemoListVersion.advance(jdbc, userId);
        return deleted;
    }

    void setTrashed(long userId, long id, Instant trashedAt) {
        int changed = jdbc.update("UPDATE memos SET trashed_at = ?, updated_at = updated_at WHERE id = ? AND user_id = ? AND trashed_at IS "
            + (trashedAt == null ? "NOT NULL" : "NULL"), trashedAt == null ? null : Timestamp.from(trashedAt), id, userId);
        if (changed != 0) MemoListVersion.advance(jdbc, userId);
    }

    void discardLedgerDraft(long userId, String key) {
        int deleted = jdbc.update("""
            DELETE FROM memos WHERE user_id = ? AND ledger_source IN ('income', 'spend', 'bill') AND ledger_key IN (?, ?)
            """, userId, "draft:" + key, "saved:" + key);
        if (deleted != 0) MemoListVersion.advance(jdbc, userId);
    }

    /** 같은 트랜잭션의 insert에서 목록 버전을 이미 바꾼 새 고지서 메모에 연결 정보를 추가한다. */
    void linkBill(long userId, long id, String ledgerKey, String label) {
        detachTrashedLedgerMemo(jdbc, userId, "bill", ledgerKey);
        jdbc.update("UPDATE memos SET ledger_source='bill', ledger_key=?, ledger_label=? WHERE id=? AND user_id=?",
            ledgerKey, label, id, userId);
    }

    /** 새 메모를 같은 거래에 연결해도 휴지통의 기존 메모 내용은 유지한다. */
    static void detachTrashedLedgerMemo(JdbcTemplate jdbc, long userId, String source, String key) {
        jdbc.update("UPDATE memos SET ledger_source=NULL, ledger_key=NULL, ledger_label=NULL, updated_at=updated_at "
            + "WHERE user_id=? AND ledger_source=? AND ledger_key=? AND trashed_at IS NOT NULL", userId, source, key);
    }

    /** 내 메모 중 있는 번호만 */
    public List<Long> ownedIds(long userId, List<Long> ids) {
        if (ids.isEmpty()) return List.of();
        var args = new java.util.ArrayList<Object>(List.of(userId));
        args.addAll(ids);
        return jdbc.queryForList("SELECT id FROM memos WHERE user_id = ? AND trashed_at IS NULL AND id IN (" + com.zip.backend.common.Sql.marks(ids) + ")", Long.class, args.toArray());
    }

    /** 홈 메모 순서 (JSON 배열 글자, 없으면 비어 있음 = 자동) */
    public Optional<String> homeMemoIds(long userId) {
        return jdbc.queryForList("SELECT home_memo_ids FROM user_settings WHERE user_id = ?", String.class, userId).stream()
            .filter(java.util.Objects::nonNull).findFirst();
    }

    /** 같은 회원의 요청을 한 줄로 (트랜잭션 맨 처음에) */
    public void lockUser(long userId) {
        jdbc.queryForList(com.zip.backend.common.Sql.LOCK_USER, Long.class, userId);
    }

    /** json: JSON 배열 글자, null 이면 자동. 설정 행이 없으면 만들어서 — 부르는 쪽이 먼저 lockUser */
    public void saveHomeMemoIds(long userId, String json) {
        if (jdbc.queryForObject("SELECT COUNT(*) FROM user_settings WHERE user_id = ?", Integer.class, userId) == 0) {
            jdbc.update("INSERT INTO user_settings (user_id) VALUES (?)", userId);
        }
        jdbc.update("UPDATE user_settings SET home_memo_ids = ? WHERE user_id = ?", json, userId);
    }
}
