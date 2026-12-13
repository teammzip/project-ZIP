package com.zip.backend.documents;

import com.zip.backend.common.ApiException;
import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

/** Azure Document Intelligence의 prebuilt-read 모델. 분석을 요청한 뒤 결과를 조회한다. */
@Component
public class AzureOcrClient {
    private static final String KEY_HEADER = "Ocp-Apim-Subscription-Key";
    private static final String ANALYZE_PATH =
        "/documentintelligence/documentModels/prebuilt-read:analyze?api-version=2024-11-30";
    // Azure 권장 조회 간격은 2초 이상이다. 최대 대기 시간은 약 30초.
    private static final Duration POLL_INTERVAL = Duration.ofSeconds(2);
    private static final int MAX_POLLS = 15;

    private final String endpoint;
    private final String apiKey;
    private final RestClient rest;
    private final Duration pollInterval;

    @Autowired
    public AzureOcrClient(@Value("${azure.document-intelligence.endpoint:}") String endpoint,
                          @Value("${azure.document-intelligence.key:}") String apiKey) {
        this(endpoint, apiKey, timedClient(), POLL_INTERVAL);
    }

    AzureOcrClient(String endpoint, String apiKey, RestClient.Builder builder, Duration pollInterval) {
        this.endpoint = endpoint.strip().replaceAll("/+$", "");
        this.apiKey = apiKey.strip();
        this.rest = builder.build();
        this.pollInterval = pollInterval;
    }

    private static RestClient.Builder timedClient() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3_000);
        factory.setReadTimeout(10_000);
        return RestClient.builder().requestFactory(factory);
    }

    public boolean enabled() { return endpoint.startsWith("https://") && !apiKey.isEmpty(); }

    public String read(DocumentPhoto photo) {
        URI operation = submit(photo);
        for (int poll = 0; poll < MAX_POLLS; poll++) {
            pause();
            JsonNode result;
            try {
                result = rest.get().uri(operation).header(KEY_HEADER, apiKey).retrieve().body(JsonNode.class);
            } catch (HttpClientErrorException.TooManyRequests error) {
                continue; // 분석은 접수됐으므로 조회만 다시 한다.
            } catch (RestClientException error) {
                throw failed();
            }
            String status = result == null ? "" : result.path("status").asString("");
            if ("notStarted".equals(status) || "running".equals(status)) continue;
            if (!"succeeded".equals(status)) throw failed();
            return text(result.path("analyzeResult").path("pages"));
        }
        throw failed();
    }

    // analyzeResult.content는 한 문단으로 본 여러 줄을 공백으로 잇기 때문에, 인쇄된 줄 단위인 pages[].lines를 쓴다.
    private static String text(JsonNode pages) {
        if (!pages.isArray() || pages.isEmpty()) throw failed();
        var lines = new ArrayList<String>();
        for (JsonNode page : pages) {
            for (JsonNode line : page.path("lines")) lines.add(line.path("content").asString(""));
        }
        return String.join("\n", lines).strip();
    }

    private URI submit(DocumentPhoto photo) {
        String location;
        try {
            location = rest.post().uri(URI.create(endpoint + ANALYZE_PATH)).header(KEY_HEADER, apiKey)
                .contentType(MediaType.parseMediaType(photo.mime())).body(photo.bytes())
                .retrieve().toBodilessEntity().getHeaders().getFirst("Operation-Location");
        } catch (HttpClientErrorException.TooManyRequests error) {
            throw new ApiException(429, "OCR 서비스 사용량 한도에 도달했어요. 나중에 다시 시도해 주세요.", "OCR_LIMIT");
        } catch (RestClientException error) {
            throw failed();
        }
        // 키를 함께 보내므로 설정한 리소스 밖의 주소는 조회하지 않는다.
        if (location == null || !location.startsWith(endpoint + "/")) throw failed();
        return URI.create(location);
    }

    private void pause() {
        try {
            Thread.sleep(pollInterval.toMillis());
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            throw failed();
        }
    }

    private static ApiException failed() {
        return new ApiException(502, "수기 신고서를 읽지 못했어요. 잠시 후 다시 시도해 주세요.", "OCR_FAILED");
    }
}
