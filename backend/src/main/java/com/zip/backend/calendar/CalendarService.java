package com.zip.backend.calendar;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.auth.RegionMatcher;
import com.zip.backend.common.ApiException;
import com.zip.backend.common.BirthCalendar;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import static com.zip.backend.common.Text.CONTROL;
import com.zip.backend.common.Ids;

/**
 * 일정 · 일정 카테고리 · 항목 버튼 (frontend/API.md 3장). 내 것만 보고 고칠 수 있어요.
 * - 일정의 category 는 카테고리 이름(없으면 null = 분류 없음). 기념일(anniv)은 시간 · 카테고리 · 완료가 없고, 매년 반복(yearly)은 기념일만.
 * - 카테고리는 처음 쓸 때 기본 5개 + 미분류를 만들어 줘요. 미분류는 이름을 바꾸거나 지울 수 없고, 지운 카테고리의 일정 · 직접 만든 항목은 미분류로 가요.
 */
@Service
public class CalendarService {
    static final int TITLE_MAX = 60;
    static final int CATEGORY_MAX = 20;
    static final int EVENTS_MAX = 10_000;
    static final int RANGE_MAX_DAYS = 400;
    private static final Set<String> SOURCES = Set.of("USER", "RENT");
    private static final Pattern TIME = Pattern.compile("([01][0-9]|2[0-3]):[0-5][0-9]");
    private static final Pattern COLOR = Pattern.compile("#[0-9a-f]{6}");

    private final CalendarRepository repository;
    private final AuthRepository auth;
    private final Clock clock;
    private final ApplicationEventPublisher changes;
    private final TransactionTemplate transaction;
    private final TransactionTemplate readOnly;

    public CalendarService(CalendarRepository repository, AuthRepository auth, Clock clock, PlatformTransactionManager transactions,
                           ApplicationEventPublisher changes) {
        this.repository = repository;
        this.auth = auth;
        this.clock = clock;
        this.changes = changes;
        this.transaction = new TransactionTemplate(transactions);
        this.readOnly = new TransactionTemplate(transactions);
        this.readOnly.setReadOnly(true);
    }

    /** 카테고리 만들기 · 바꾸기. color: "#rrggbb", 빈 문자열은 자동 색으로 되돌림, 생략(null)은 그대로 */
    public record NameInput(String name, String color) {}
    public record PresetInput(String title, String category) {}
    public record EventChanged(long userId) {}

    // ---------- 일정 ----------

    public record EventListResponse(String tag, List<CalendarEventResponse> items) {}

    private LocalDate[] range(String from, String to) {
        LocalDate start = null, end = null;
        if (from != null || to != null) {
            start = date(from, "from");
            end = date(to, "to");
            if (end.isBefore(start) || ChronoUnit.DAYS.between(start, end) > RANGE_MAX_DAYS) {
                throw new ApiException(400, "기간은 " + RANGE_MAX_DAYS + "일 이내로 골라 주세요.");
            }
        }
        return new LocalDate[] {start, end};
    }

    public List<CalendarEventResponse> events(long userId, String from, String to) {
        return events(userId, from, to, null).items();
    }

    /** 변경 값과 목록을 한 SQL로 읽는다. 기간 오류는 조건부 요청에서도 400이다. */
    public EventListResponse events(long userId, String from, String to, String ifNoneMatch) {
        LocalDate[] bounds = range(from, to);
        String expected = CalendarListVersion.expectedVersion(userId, from, to, ifNoneMatch);
        var list = repository.events(userId, bounds[0], bounds[1], EVENTS_MAX, expected);
        String tag = CalendarListVersion.tag(userId, from, to, list.version());
        if (expected.equals(list.version())) return new EventListResponse(tag, List.of());
        var birthday = list.birthday();
        if (birthday == null) return new EventListResponse(tag, list.rows().stream().map(CalendarService::event).toList());
        var visible = new ArrayList<CalendarEventResponse>();
        for (var row : list.rows()) {
            if (!birthday.covers(row.id(), row.title(), row.date(), row.anniv(), row.yearly(), row.calendarType(), row.originalDate(), row.leapMonth())) {
                visible.add(event(row));
            }
        }
        visible.add(birthday.response());
        return new EventListResponse(tag, List.copyOf(visible));
    }

    @Transactional
    public CalendarEventResponse createEvent(long userId, CalendarEventRequest.Create input) {
        if (input == null) throw new ApiException(400, "일정 내용을 보내 주세요.");
        repository.ensureDefaults(userId);
        if (repository.countEvents(userId) >= EVENTS_MAX) throw new ApiException(400, "일정은 " + String.format("%,d", EVENTS_MAX) + "개까지 만들 수 있어요.");
        var blank = new CalendarRepository.EventRow(0, null, null, null, null, null, false, "USER", false, false, "solar", null, false, "lastDay", false);
        var values = values(userId, blank, input, input.source());
        long id = repository.insertEvent(userId, values, now());
        changes.publishEvent(new EventChanged(userId));
        return event(repository.event(userId, id).orElseThrow());
    }

    @Transactional
    public CalendarEventResponse updateEvent(long userId, String eventId, CalendarEventRequest.Update input) {
        long id = Ids.parse(eventId, "일정");
        var before = repository.event(userId, id).orElseThrow(() -> Ids.notFound("일정"));
        if (input == null) throw new ApiException(400, "바꿀 내용을 보내 주세요.");
        repository.updateEvent(userId, id, values(userId, before, input, null), now());
        changes.publishEvent(new EventChanged(userId));
        return event(repository.event(userId, id).orElseThrow());
    }

    @Transactional
    public void deleteEvent(long userId, String eventId) {
        if (repository.deleteEvent(userId, Ids.parse(eventId, "일정")) == 0) throw Ids.notFound("일정");
        changes.publishEvent(new EventChanged(userId));
    }

    /** 보낸 칸만 검사해서 바꿈 */
    private CalendarRepository.EventValues values(long userId, CalendarRepository.EventRow e, CalendarEventRequest in, String requestedSource) {
        var date = in.date() == null ? e.date() : date(in.date(), "date");
        if (date == null) throw new ApiException(400, "날짜(date)를 보내 주세요.");
        var title = e.title();
        if (in.title() != null) {
            title = in.title().strip();
            int length = title.codePointCount(0, title.length());
            if (length == 0 || length > TITLE_MAX || CONTROL.matcher(title).find()) throw new ApiException(400, "제목은 " + TITLE_MAX + "자 이내 한 줄로 입력해 주세요.");
        }
        if (title == null) throw new ApiException(400, "제목(title)을 보내 주세요.");
        var time = e.time();
        if (in.time() != null) {
            if (!in.time().isEmpty() && !TIME.matcher(in.time()).matches()) throw new ApiException(400, "시간은 HH:MM 이에요 (종일이면 빈 값).");
            time = in.time().isEmpty() ? null : LocalTime.parse(in.time());
        }
        // 저장된 분류 번호를 그대로 쓴다 (수정 때 이름으로 다시 찾지 않음). 분류를 바꿀 때만 이름으로 찾는다
        Long categoryId = e.categoryId();
        if (in.category() != null) {
            categoryId = in.category().isEmpty() ? null
                : repository.categoryByName(userId, in.category()).orElseThrow(() -> new ApiException(400, "없는 카테고리예요: " + in.category())).id();
        }
        boolean anniv = in.anniv() == null ? e.anniv() : in.anniv();
        boolean birthday = in.birthday() == null ? e.birthday() : in.birthday();
        if (birthday && !anniv) throw new ApiException(400, "생일은 기념일로 등록해 주세요.");
        boolean yearly = in.yearly() == null ? e.yearly() : in.yearly();
        boolean done = in.done() == null ? e.done() : in.done();
        if (yearly && !anniv) throw new ApiException(400, "매년 반복은 기념일만 할 수 있어요.");
        if (anniv) {
            // 기념일은 끝낼 할 일이 아니라서 시간 · 카테고리 · 완료가 없음
            time = null;
            categoryId = null;
            done = false;
        }
        var source = e.source();
        if (requestedSource != null) {
            if (!SOURCES.contains(requestedSource)) throw new ApiException(400, "source 는 USER 또는 RENT 예요.");
            source = requestedSource;
        }
        String type = in.calendarType() == null ? e.calendarType() : in.calendarType();
        boolean leap = in.leapMonth() == null ? e.leapMonth() : in.leapMonth();
        String fallback = in.calendarFallback() == null ? e.calendarFallback() : in.calendarFallback();
        if (!("lastDay".equals(fallback) || "solar".equals(fallback))) throw new ApiException(400, "음력 날짜 대체 방식을 확인해 주세요.");
        BirthCalendar.validateType(type, leap);
        String original = in.originalDate() == null ? e.originalDate() : in.originalDate();
        if ("lunar".equals(type)) {
            if (birthday) {
                date = BirthCalendar.toSolar(original, type, leap);
                if (date.getYear() < 1900 || date.getYear() > 2200) throw new ApiException(400, "기념일 날짜를 확인해 주세요.");
            } else if (!anniv || e.birthday() || !"lunar".equals(e.calendarType()) || !date.equals(e.date())
                || !Objects.equals(original, e.originalDate()) || leap != e.leapMonth() || !fallback.equals(e.calendarFallback())) {
                throw new ApiException(400, "음력 날짜는 생일에서만 설정하거나 바꿀 수 있어요.");
            }
        } else {
            original = null;
            leap = false;
        }
        return new CalendarRepository.EventValues(date, time, title, categoryId, done, source, anniv, yearly, type, original, leap, fallback, birthday);
    }

    // ---------- 카테고리 ----------

    public List<CalendarCategoryResponse> categories(long userId) {
        return readWithDefaults(userId, () -> categoryList(userId));
    }

    private List<CalendarCategoryResponse> categoryList(long userId) {
        var itemsByCategory = new HashMap<Long, List<String>>();
        for (var preset : repository.defaultPresets(userId)) {
            itemsByCategory.computeIfAbsent(preset.categoryId(), key -> new ArrayList<>()).add(preset.title());
        }
        return repository.categories(userId).stream()
            .map(category -> new CalendarCategoryResponse(Long.toString(category.id()), category.name(), category.ico(),
                category.color(), category.system(), List.copyOf(itemsByCategory.getOrDefault(category.id(), List.of()))))
            .toList();
    }

    @Transactional
    public CalendarCategoryResponse createCategory(long userId, NameInput input) {
        repository.ensureDefaults(userId);
        var name = categoryName(input);
        var color = input.color() == null ? null : categoryColor(input.color());
        long id = repository.insertCategory(userId, name, CalendarDefaults.CUSTOM_ICO, null, repository.nextCategoryOrder(userId));
        if (id == 0) throw new ApiException(409, "같은 이름의 카테고리가 이미 있어요.");
        if (color != null) repository.setCategoryColor(userId, id, color);
        return new CalendarCategoryResponse(Long.toString(id), name, CalendarDefaults.CUSTOM_ICO, color, false, List.of());
    }

    /** 이름 · 색 바꾸기 (보낸 것만). 미분류는 이름은 못 바꾸고 색만 바꿀 수 있음 */
    @Transactional
    public void renameCategory(long userId, String categoryId, NameInput input) {
        var category = repository.category(userId, Ids.parse(categoryId, "카테고리")).orElseThrow(() -> Ids.notFound("카테고리"));
        boolean recolor = input != null && input.color() != null;
        if (!recolor || input.name() != null) {
            if (category.system()) throw new ApiException(400, "미분류는 이름을 바꿀 수 없어요.");
            var name = categoryName(input);
            try {
                repository.renameCategory(userId, category.id(), name);
            } catch (DuplicateKeyException exists) {
                throw new ApiException(409, "같은 이름의 카테고리가 이미 있어요.");
            }
        }
        if (recolor) repository.setCategoryColor(userId, category.id(), categoryColor(input.color()));
    }

    /** "#rrggbb" (대문자는 소문자로), 빈 문자열은 null = 자동 색 */
    private static String categoryColor(String raw) {
        var color = raw.strip().toLowerCase(java.util.Locale.ROOT);
        if (color.isEmpty()) return null;
        if (!COLOR.matcher(color).matches()) throw new ApiException(400, "색은 #RRGGBB 형식으로 보내 주세요.");
        return color;
    }

    @Transactional
    public void deleteCategory(long userId, String categoryId) {
        var category = repository.category(userId, Ids.parse(categoryId, "카테고리")).orElseThrow(() -> Ids.notFound("카테고리"));
        if (category.system()) throw new ApiException(400, "미분류는 삭제할 수 없어요.");
        repository.deleteCategory(userId, category.id(), repository.uncategorizedId(userId));
    }

    private static String categoryName(NameInput input) {
        var name = input == null || input.name() == null ? "" : input.name().strip();
        int length = name.codePointCount(0, name.length());
        if (length == 0 || length > CATEGORY_MAX || CONTROL.matcher(name).find()) throw new ApiException(400, "카테고리 이름은 " + CATEGORY_MAX + "자 이내로 입력해 주세요.");
        if (name.equals(CalendarDefaults.UNCATEGORIZED)) throw new ApiException(409, "같은 이름의 카테고리가 이미 있어요.");
        return name;
    }

    // ---------- 항목 버튼 (직접 만든 것) ----------

    public List<CalendarPresetResponse> presets(long userId) {
        return readWithDefaults(userId, () -> repository.customPresets(userId).stream().map(CalendarService::preset).toList());
    }

    private <T> List<T> readWithDefaults(long userId, Supplier<List<T>> load) {
        var existing = readOnly.execute(status -> repository.hasCategories(userId) ? load.get() : null);
        if (existing != null) return existing;

        // MySQL REPEATABLE READ에서 먼저 잠근 뒤 읽어야 대기 중 커밋된 기본값을 볼 수 있어요.
        return transaction.execute(status -> {
            repository.ensureDefaults(userId);
            return load.get();
        });
    }

    /** 같은 카테고리에 같은 이름이 이미 있으면 새로 만들지 않고 그것을 돌려줘요 */
    @Transactional
    public CalendarPresetResponse createPreset(long userId, PresetInput input) {
        repository.ensureDefaults(userId);
        var title = presetTitle(input);
        long categoryId = presetCategory(userId, input);
        var existing = repository.presetByTitle(userId, categoryId, title);
        if (existing.isPresent()) return preset(existing.get());
        long id = repository.insertPreset(userId, categoryId, title);
        return preset(repository.preset(userId, id).orElseThrow());
    }

    @Transactional
    public CalendarPresetResponse updatePreset(long userId, String presetId, PresetInput input) {
        var before = repository.preset(userId, Ids.parse(presetId, "항목")).filter(CalendarRepository.PresetRow::custom).orElseThrow(() -> Ids.notFound("항목"));
        var title = presetTitle(input);
        long categoryId = presetCategory(userId, input);
        var clash = repository.presetByTitle(userId, categoryId, title).filter(p -> p.id() != before.id());
        if (clash.isPresent()) throw new ApiException(409, "같은 카테고리에 같은 이름의 항목이 있어요.");
        repository.updatePreset(userId, before.id(), categoryId, title);
        return preset(repository.preset(userId, before.id()).orElseThrow());
    }

    @Transactional
    public void deletePreset(long userId, String presetId) {
        if (repository.deletePreset(userId, Ids.parse(presetId, "항목")) == 0) throw Ids.notFound("항목");
    }

    private static String presetTitle(PresetInput input) {
        var title = input == null || input.title() == null ? "" : input.title().strip();
        int length = title.codePointCount(0, title.length());
        if (length == 0 || length > TITLE_MAX || CONTROL.matcher(title).find()) throw new ApiException(400, "항목 이름은 " + TITLE_MAX + "자 이내로 입력해 주세요.");
        return title;
    }

    private long presetCategory(long userId, PresetInput input) {
        var name = input == null || input.category() == null || input.category().isBlank() ? CalendarDefaults.UNCATEGORIZED : input.category();
        return repository.categoryByName(userId, name).orElseThrow(() -> new ApiException(400, "없는 카테고리예요: " + name)).id();
    }

    // ---------- 쓰레기 배출표 ----------

    public TrashScheduleResponse myTrashSchedule(long userId) {
        var addresses = repository.trashAddresses(userId);
        if (addresses.home() == null && addresses.address() == null) return new TrashScheduleResponse(null, List.of());
        var districts = auth.districts();
        // 내 집 주소로 시군구를 못 찾으면 회원 주소로 다시 찾음
        return RegionMatcher.matchFirst(districts, addresses.home(), addresses.address())
            .flatMap(regionId -> districts.stream().filter(district -> district.id().equals(regionId)).findFirst())
            .map(district -> new TrashScheduleResponse(district.displayName(), trashSchedules(district.id())))
            .orElseGet(() -> new TrashScheduleResponse(null, List.of()));
    }

    private List<TrashScheduleResponse.Item> trashSchedules(String regionId) {
        return repository.trashSchedules(Ids.parse(regionId, "동네")).stream()
            .map(row -> new TrashScheduleResponse.Item(
                row.place(), trashKind(row.general()), trashKind(row.food()), trashKind(row.recycle())))
            .toList();
    }

    private static TrashScheduleResponse.Kind trashKind(CalendarRepository.TrashKind kind) {
        return kind == null ? null : new TrashScheduleResponse.Kind(kind.days(), kind.startTime());
    }

    // ---------- 공통 ----------

    private java.time.Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.SECONDS); // MySQL DATETIME 반올림 대비
    }

    private static LocalDate date(String value, String what) {
        if (value == null || !value.matches("\\d{4}-\\d{2}-\\d{2}")) throw new ApiException(400, what + " 는 YYYY-MM-DD 날짜예요.");
        try {
            var date = LocalDate.parse(value);
            if (date.getYear() < 1900 || date.getYear() > 2200) throw new ApiException(400, what + " 날짜를 확인해 주세요.");
            return date;
        } catch (DateTimeParseException wrong) {
            throw new ApiException(400, what + " 날짜를 확인해 주세요.");
        }
    }



    private static CalendarEventResponse event(CalendarRepository.EventRow e) {
        return new CalendarEventResponse(
            Long.toString(e.id()),
            e.date().toString(),
            e.time() == null ? "" : e.time().toString().substring(0, 5),
            e.title(),
            e.category(),
            e.done(),
            e.source(),
            e.anniv(),
            e.yearly(),
            "lunar".equals(e.calendarType()) ? "lunar" : null,
            e.originalDate(),
            "lunar".equals(e.calendarType()) ? e.leapMonth() : null,
            "lunar".equals(e.calendarType()) ? e.calendarFallback() : null,
            e.birthday() ? true : null
        );
    }

    private static CalendarPresetResponse preset(CalendarRepository.PresetRow p) {
        return new CalendarPresetResponse(Long.toString(p.id()), p.title(), p.category());
    }
}
