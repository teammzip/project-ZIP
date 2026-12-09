package com.zip.backend.memo;

import java.time.Clock;
import java.sql.Timestamp;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** 가계부 저장 트랜잭션 안에서 기존 메모장에 등록. 같은 원본은 한 메모만 유지한다. */
@Service
public class LedgerMemoWriter {
    private final JdbcTemplate jdbc;
    private final Clock clock;
    public LedgerMemoWriter(JdbcTemplate jdbc,Clock clock) { this.jdbc=jdbc;this.clock=clock; }
    public void deleteLinked(long user, String source, String key) {
        int deleted = jdbc.update("DELETE FROM memos WHERE user_id=? AND ledger_source=? AND ledger_key=?", user, source, key);
        if (deleted != 0) MemoListVersion.advance(jdbc, user);
    }

    public void updateLabel(long user, String source, String key, String label) {
        int updated = jdbc.update("UPDATE memos SET ledger_label=? WHERE user_id=? AND ledger_source=? AND ledger_key=?", label, user, source, key);
        if (updated != 0) MemoListVersion.advance(jdbc, user);
    }

    public void save(long user,String source,String key,String title,String body) {
        var ids=jdbc.queryForList("SELECT id FROM memos WHERE user_id=? AND ledger_source=? AND ledger_key=? AND trashed_at IS NULL",Long.class,user,source,key);
        var now=Timestamp.from(clock.instant().truncatedTo(java.time.temporal.ChronoUnit.SECONDS));
        if(!ids.isEmpty()) {
            jdbc.update("UPDATE memos SET body=?,updated_at=?,ledger_label=? WHERE id=? AND user_id=?",body,now,title,ids.get(0),user);
            MemoListVersion.advance(jdbc, user);
        } else if(!body.isBlank()) {
            MemoRepository.detachTrashedLedgerMemo(jdbc, user, source, key);
            jdbc.update("INSERT INTO memos(user_id,title,body,color,is_pinned,is_checklist,items,created_at,updated_at,ledger_source,ledger_key,ledger_label) VALUES (?,?,?,'노랑',FALSE,FALSE,'[]',?,?,?,?,?)",user,title.length()>60?title.substring(0,60):title,body,now,now,source,key,title);
            MemoListVersion.advance(jdbc, user);
        }
    }
    public MapMemo attach(long user,String source,String key,String memoId,String context) {
        long id=com.zip.backend.bills.BillInput.id(memoId);
        var rows=jdbc.query("SELECT title,body,ledger_source,ledger_key FROM memos WHERE id=? AND user_id=? AND trashed_at IS NULL",(rs,n)-> {
            var data=new java.util.HashMap<String,String>(); data.put("title",rs.getString("title")); data.put("body",rs.getString("body")); data.put("ledger_source",rs.getString("ledger_source")); data.put("ledger_key",rs.getString("ledger_key")); return data;
        },id,user);
        if(rows.isEmpty()) throw new com.zip.backend.common.ApiException(404,"내 메모를 찾을 수 없어요.");
        var row=rows.get(0);
        String memoKey=java.util.Objects.toString(row.get("ledger_key"),"");
        if(!source.equals(row.get("ledger_source")) || !(key.equals(memoKey) || memoKey.startsWith("draft:") || memoKey.startsWith("saved:"))) throw new com.zip.backend.common.ApiException(409,"다른 가계부 기록의 메모예요.");
        var existing=jdbc.queryForList("SELECT id FROM memos WHERE user_id=? AND ledger_source=? AND ledger_key=? AND id<>? AND trashed_at IS NULL",Long.class,user,source,key,id);
        if(!existing.isEmpty()) throw new com.zip.backend.common.ApiException(409,"이미 연결된 메모가 있어요. 기존 메모를 열어 주세요.");
        MemoRepository.detachTrashedLedgerMemo(jdbc, user, source, key);
        jdbc.update("UPDATE memos SET ledger_key=?,ledger_label=? WHERE id=? AND user_id=?",key,context,id,user);
        MemoListVersion.advance(jdbc, user);
        return new MapMemo(memoId,java.util.Objects.toString(row.get("title"),""),java.util.Objects.toString(row.get("body"),""));
    }
    public record MapMemo(String id,String title,String body) {}
}
