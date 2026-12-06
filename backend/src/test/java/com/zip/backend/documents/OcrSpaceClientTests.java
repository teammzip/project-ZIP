package com.zip.backend.documents;

import com.zip.backend.common.ApiException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class OcrSpaceClientTests {
    private static final String ENDPOINT = "https://api.ocr.space/parse/image";
    private static final DocumentPhoto PHOTO = new DocumentPhoto(new byte[]{65, 66, 67}, "image/png");
    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final OcrSpaceClient client = new OcrSpaceClient("test-ocr-key", builder);

    @Test void sendsPhotoAndEngineInMultipartAndPreservesTextLines() {
        server.expect(requestTo(ENDPOINT)).andExpect(method(HttpMethod.POST)).andExpect(header("apikey", "test-ocr-key"))
            .andExpect(content().contentTypeCompatibleWith(MediaType.MULTIPART_FORM_DATA))
            .andExpect(content().string(allOf(containsString("name=\"file\"; filename=\"report.png\""),
                containsString("Content-Type: image/png"), containsString("\r\nABC\r\n"))))
            .andExpect(content().multipartDataContains(Map.of(
                "OCREngine", "3", "isOverlayRequired", "false", "detectOrientation", "true", "isTable", "true")))
            .andRespond(withSuccess("""
                {"OCRExitCode":1,"IsErroredOnProcessing":false,"ParsedResults":[
                  {"FileParseExitCode":"1","ParsedText":"  신고인 가상\\n가스 48,570원\\n"}]}
                """, MediaType.APPLICATION_JSON));
        assertEquals("신고인 가상\n가스 48,570원", client.read(PHOTO));
        server.verify();
    }

    @Test void treatsProviderNoTextMarkerAsEmptyText() {
        server.expect(requestTo(ENDPOINT)).andRespond(withSuccess("""
            {"OCRExitCode":1,"IsErroredOnProcessing":false,"ParsedResults":[
              {"FileParseExitCode":"1","ParsedText":"  *[No text detected]*\\n"}]}
            """, MediaType.APPLICATION_JSON));
        assertEquals("", client.read(PHOTO));
        server.verify();
    }

    @Test void treatsAnUnreadableTableAsEmptyText() {
        server.expect(requestTo(ENDPOINT)).andRespond(withSuccess("""
            {"OCRExitCode":1,"IsErroredOnProcessing":false,"ParsedResults":[
              {"FileParseExitCode":1,"ParsedText":"| | | | | |\\n| :----"}]}
            """, MediaType.APPLICATION_JSON));
        assertEquals("", client.read(PHOTO));
        server.verify();
    }

    @Test void rejectsFailedOrIncompleteProviderResponses() {
        server.expect(requestTo(ENDPOINT)).andRespond(withSuccess("""
            {"OCRExitCode":1,"IsErroredOnProcessing":false,"ParsedResults":[{"FileParseExitCode":-10,"ParsedText":"부분 응답"}]}
            """, MediaType.APPLICATION_JSON));
        server.expect(requestTo(ENDPOINT)).andRespond(withSuccess("garbled response", MediaType.APPLICATION_JSON));
        for (int attempt = 0; attempt < 2; attempt++) {
            var error = assertThrows(ApiException.class, () -> client.read(PHOTO));
            assertEquals(502, error.status());
            assertEquals("OCR_FAILED", error.code());
        }
        server.verify();
    }

    @Test void exposesProviderRateLimitWithoutProviderErrorDetails() {
        server.expect(requestTo(ENDPOINT)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).body("provider diagnostics"));
        var error = assertThrows(ApiException.class, () -> client.read(PHOTO));
        assertEquals(429, error.status());
        assertEquals("OCR_LIMIT", error.code());
        assertFalse(error.getMessage().contains("provider diagnostics"));
        server.verify();
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "ZIP_LIVE_OCR_IMAGE", matches = ".+")
    void readsHandwritingFromOcrSpace() throws Exception {
        var client = new OcrSpaceClient(System.getenv().getOrDefault("OCR_SPACE_API_KEY", ""));
        assertTrue(client.enabled(), "Configure OCR_SPACE_API_KEY before running the live check");
        String expected = System.getenv("ZIP_LIVE_OCR_EXPECTED");
        assertFalse(expected == null || expected.isBlank(), "Set ZIP_LIVE_OCR_EXPECTED to a phrase from the handwritten sample");
        var path = Path.of(System.getenv("ZIP_LIVE_OCR_IMAGE"));
        String name = path.getFileName().toString();
        String mime = name.toLowerCase(Locale.ROOT).endsWith(".png") ? "image/png" : "image/jpeg";
        try (var bytes = Files.newInputStream(path)) {
            var photo = DocumentPhoto.readReport(new MockMultipartFile("photo", name, mime, bytes));
            assertTrue(client.read(photo).contains(expected), "The handwritten phrase was absent from the OCR response");
        }
    }
}
