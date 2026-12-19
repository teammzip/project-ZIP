package com.zip.backend.bills;

import com.google.zxing.*;
import com.google.zxing.client.j2se.BufferedImageLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import java.io.*;
import java.util.Arrays;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;

/** Decode uploaded pixels only; never open URLs contained in an untrusted QR. */
public final class BillQrReader {
    private static final Pattern URL=Pattern.compile("(?:[a-z][a-z0-9+.-]*://|www\\.)[\\w\\-.~:/?#\\[\\]@!$&'()*+,;=%]+",Pattern.CASE_INSENSITIVE);
    private BillQrReader() {}
    /** AI에 함께 보낼 QR 글. 링크만 있으면 금액·기한의 근거로 쓰지 않고 식별값이 들어 있을 수 있어 빈 문자열을 돌려줌 */
    public static String reference(byte[] bytes) {
        String text=read(bytes).strip();
        return Arrays.stream(text.split("\\s+")).allMatch(part -> URL.matcher(part).matches()) ? "" : text;
    }
    public static String read(byte[] bytes) {
        try (var stream=ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers=ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) return "";
            var reader=readers.next();
            try {
                reader.setInput(stream);
                if ((long)reader.getWidth(0)*reader.getHeight(0)>20_000_000) throw BillInput.bad("사진 크기가 너무 커요. 해상도를 줄여 주세요.");
                var image=reader.read(0);
                return new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(new BufferedImageLuminanceSource(image))),
                    java.util.Map.of(DecodeHintType.POSSIBLE_FORMATS,java.util.List.of(BarcodeFormat.QR_CODE),DecodeHintType.TRY_HARDER,true)).getText();
            } finally { reader.dispose(); }
        } catch (IOException | NotFoundException error) { return ""; }
    }
}
