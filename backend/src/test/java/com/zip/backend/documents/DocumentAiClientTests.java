package com.zip.backend.documents;

import com.google.auth.oauth2.AccessToken;
import com.google.auth.oauth2.GoogleCredentials;
import java.time.Instant;
import java.util.Date;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class DocumentAiClientTests {
    @Test void sendsImageToRegionalProcessorAndReturnsTranscription() throws Exception {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var credentials = GoogleCredentials.create(new AccessToken("test-bearer", Date.from(Instant.now().plusSeconds(3600))));
        var client = new DocumentAiClient("zip-test", "eu", "sample", builder, credentials);
        server.expect(requestTo("https://eu-documentai.googleapis.com/v1/projects/zip-test/locations/eu/processors/sample:process"))
            .andExpect(method(HttpMethod.POST)).andExpect(header("Authorization", "Bearer test-bearer"))
            .andExpect(content().json("""
                {"rawDocument":{"mimeType":"image/png","content":"AQID"},"fieldMask":"text"}
                """))
            .andRespond(withSuccess("{\"document\":{\"text\":\"신고인 가상\"}}", MediaType.APPLICATION_JSON));
        assertEquals("신고인 가상", client.read(new DocumentPhoto(new byte[]{1, 2, 3}, "image/png")));
        server.verify();
    }
}
