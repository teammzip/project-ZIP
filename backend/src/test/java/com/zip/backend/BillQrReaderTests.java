package com.zip.backend;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.MultiFormatWriter;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.zip.backend.bills.BillQrReader;
import java.io.ByteArrayOutputStream;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class BillQrReaderTests {
    @Test void decodesQrPixelsWithoutOpeningUrl() throws Exception {
        String text="https://example.invalid/bill?amount=42000&dueDate=2026-12-05";
        assertEquals(text,BillQrReader.read(qr(text)));
    }
    @Test void referenceLeavesOutUrlOnlyQr() throws Exception {
        for (String text : new String[]{"https://example.invalid/bill?id=1&amount=42000","HTTP://EXAMPLE.INVALID/B","www.example.invalid/bill",
            "billapp://pay?id=1"," https://example.invalid/a\nhttps://example.invalid/b "})
            assertEquals("",BillQrReader.reference(qr(text)),text);
        assertEquals("",BillQrReader.reference(new byte[]{1,2,3}));
    }
    @Test void referenceKeepsQrWithBillText() throws Exception {
        for (String text : new String[]{"amount=42000;dueDate=2026-12-05","https://example.invalid/bill amount=42000","https://example.invalid/bill|42000|20261205"})
            assertEquals(text,BillQrReader.reference(qr(text)));
    }
    static byte[] qr(String text) throws Exception {
        var output=new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(new MultiFormatWriter().encode(text,BarcodeFormat.QR_CODE,320,320),"PNG",output);
        return output.toByteArray();
    }
    @Test void invalidImageHasNoQr() {
        assertEquals("",BillQrReader.read(new byte[]{1,2,3}));
    }
}
