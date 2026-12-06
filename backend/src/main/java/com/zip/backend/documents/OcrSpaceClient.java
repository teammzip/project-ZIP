package com.zip.backend.documents;

import com.zip.backend.common.ApiException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

@Component
public class OcrSpaceClient {
    private static final String ENDPOINT = "https://api.ocr.space/parse/image";
    private final String apiKey;
    private final RestClient rest;

    @Autowired
    public OcrSpaceClient(@Value("${zip.ocr-space.api-key:}") String apiKey) {
        this(apiKey, timedClient());
    }

    OcrSpaceClient(String apiKey, RestClient.Builder builder) {
        this.apiKey = apiKey.strip();
        this.rest = builder.build();
    }

    private static RestClient.Builder timedClient() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3_000);
        factory.setReadTimeout(35_000);
        return RestClient.builder().requestFactory(factory);
    }

    public boolean enabled() { return !apiKey.isEmpty(); }

    public String read(DocumentPhoto photo) {
        String filename = "image/png".equals(photo.mime()) ? "report.png" : "report.jpg";
        var fileHeaders = new HttpHeaders();
        fileHeaders.setContentType(MediaType.parseMediaType(photo.mime()));
        fileHeaders.setContentDispositionFormData("file", filename);
        var parts = new LinkedMultiValueMap<String, Object>();
        parts.add("file", new HttpEntity<>(photo.bytes(), fileHeaders));
        parts.add("OCREngine", "3");
        parts.add("isOverlayRequired", "false");
        parts.add("detectOrientation", "true");
        parts.add("isTable", "true");

        JsonNode result;
        try {
            result = rest.post().uri(ENDPOINT).header("apikey", apiKey)
                .contentType(MediaType.MULTIPART_FORM_DATA).body(parts).retrieve().body(JsonNode.class);
        } catch (HttpClientErrorException.TooManyRequests error) {
            throw new ApiException(429, "OCR 서비스 사용량 한도에 도달했어요. 나중에 다시 시도해 주세요.", "OCR_LIMIT");
        } catch (RestClientException error) {
            throw failed();
        }
        if (result == null || result.path("OCRExitCode").asInt() != 1 || result.path("IsErroredOnProcessing").asBoolean()) {
            throw failed();
        }
        var page = result.path("ParsedResults").path(0);
        var text = page.path("ParsedText");
        if (page.path("FileParseExitCode").asInt() != 1 || !text.isString()) throw failed();
        String recognized = text.asString().strip();
        if ("*[No text detected]*".equals(recognized)) return "";
        // Engine 3 can return an empty Markdown table when it cannot read any of its cells.
        return recognized.contains("|") && recognized.matches("[|:\\-\\s]+") ? "" : recognized;
    }

    private static ApiException failed() {
        return new ApiException(502, "수기 신고서를 읽지 못했어요. 잠시 후 다시 시도해 주세요.", "OCR_FAILED");
    }
}
