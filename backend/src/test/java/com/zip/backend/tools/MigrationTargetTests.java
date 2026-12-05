package com.zip.backend.tools;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.env.MockEnvironment;

class MigrationTargetTests {
    private static final String BACKEND_URL = "jdbc:mysql://localhost:3306/test_db?connectionTimeZone=Asia/Seoul";

    @Test
    void resolvesSameImportedLocalUrlAndEnvironmentOverrideAsBackend(@TempDir Path configDirectory) throws IOException {
        var mainConfig = Files.writeString(configDirectory.resolve("application.properties"), """
            spring.config.import=application-local.properties
            spring.datasource.url=${DB_URL:jdbc:mysql://localhost:3306/default_db}
            """);
        Files.writeString(configDirectory.resolve("application-local.properties"), "DB_URL=" + BACKEND_URL);

        var local = new MockEnvironment().withProperty("spring.config.location", mainConfig.toUri().toString());
        assertThat(MigrationTarget.backendUrl(local)).isEqualTo(BACKEND_URL);

        var overridden = new MockEnvironment().withProperty("spring.config.location", mainConfig.toUri().toString())
            .withProperty("DB_URL", "jdbc:mysql://localhost:4306/override_db");
        assertThat(MigrationTarget.backendUrl(overridden)).isEqualTo("jdbc:mysql://localhost:4306/override_db");
    }

    @Test
    void reusesBackendUrlWhenExplicitTargetIsMissingOrMatches() {
        var target = MigrationTarget.parse(BACKEND_URL, "spring.datasource.url");
        assertThat(target.urlForMigration(BACKEND_URL, null)).isEqualTo(BACKEND_URL);
        assertThat(target.urlForMigration(BACKEND_URL, "jdbc:mysql://LOCALHOST/test_db?sslMode=REQUIRED"))
            .isEqualTo(BACKEND_URL);
    }

    @Test
    void rejectsDifferentHostPortOrDatabaseInSharedTargetMode() {
        var target = MigrationTarget.parse(BACKEND_URL, "spring.datasource.url");
        for (var other : new String[] {
            "jdbc:mysql://other-host:3306/test_db", "jdbc:mysql://localhost:4306/test_db",
            "jdbc:mysql://localhost:3306/other_db"
        }) {
            assertThatIllegalArgumentException().isThrownBy(() -> target.urlForMigration(BACKEND_URL, other))
                .withMessageContaining("points to a different MySQL target");
        }
    }

    @Test
    void blocksEmbeddedAccountOptionsAndOmitsUrlOptionsFromComparison() {
        var withAccount = BACKEND_URL + "&user=test-user&%70assword=test-value";
        var target = MigrationTarget.parse(withAccount, "spring.datasource.url");
        assertThat(target.toString()).isEqualTo("localhost:3306/test_db");
        assertThatIllegalArgumentException().isThrownBy(() -> target.urlForMigration(withAccount, null))
            .withMessageContaining("must not supply account options")
            .withMessageNotContaining("test-value");
    }
}
