package id.my.ryntaxtools.app;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/* Penulis berkas murni Java (tanpa Android): PPTX dan Motion Photo. */
final class RxBerkas {
    private RxBerkas() { }

    static final class Slide {
        final String judul;
        final List<String> poin = new ArrayList<>();
        Slide(String j) { judul = j; }
    }

    /* "# Judul" lalu "- poin", sama seperti versi web */
    static List<Slide> kerangka(String teks) {
        List<Slide> a = new ArrayList<>();
        for (String l : teks.split("\n")) {
            l = l.trim();
            if (l.isEmpty()) continue;
            if (l.charAt(0) == '#') a.add(new Slide(l.replaceFirst("^#+\\s*", "")));
            else if (!a.isEmpty()) a.get(a.size() - 1).poin.add(l.replaceFirst("^[-•*]\\s*", ""));
        }
        return a;
    }

    private static final String NS = " xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\""
            + " xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\""
            + " xmlns:p=\"http://schemas.openxmlformats.org/presentationml/2006/main\"";
    private static final String REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
    private static final String CT = "application/vnd.openxmlformats-officedocument.";
    private static final String GRUP = "<p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>";

    private static String xml(String s) {
        return s.replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]", "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private static void isi(ZipOutputStream z, String nama, String s) throws IOException {
        z.putNextEntry(new ZipEntry(nama));
        z.write(("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" + s).getBytes(StandardCharsets.UTF_8));
        z.closeEntry();
    }

    private static String rels(String... jenisTarget) {
        StringBuilder s = new StringBuilder("<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
        for (int i = 0; i < jenisTarget.length; i += 2)
            s.append("<Relationship Id=\"rId").append(i / 2 + 1).append("\" Type=\"").append(REL).append(jenisTarget[i])
                    .append("\" Target=\"").append(jenisTarget[i + 1]).append("\"/>");
        return s.append("</Relationships>").toString();
    }

    private static long emu(double inci) { return Math.round(inci * 914400); }

    private static String bentuk(int id, double x, double y, double w, double h, String isiBentuk, String teks) {
        return "<p:sp><p:nvSpPr><p:cNvPr id=\"" + id + "\" name=\"b" + id + "\"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x=\""
                + emu(x) + "\" y=\"" + emu(y) + "\"/><a:ext cx=\"" + emu(w) + "\" cy=\"" + emu(h) + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom>"
                + isiBentuk + "</p:spPr>" + teks + "</p:sp>";
    }

    private static String warna(String hex) { return "<a:solidFill><a:srgbClr val=\"" + hex + "\"/></a:solidFill>"; }

    private static String teks(List<String> baris, int ukuran, boolean tebal, boolean butir, String fg, String jangkar) {
        StringBuilder s = new StringBuilder("<p:txBody><a:bodyPr wrap=\"square\" anchor=\"" + jangkar + "\"><a:normAutofit/></a:bodyPr><a:lstStyle/>");
        for (String t : baris)
            s.append("<a:p>").append(butir ? "<a:pPr marL=\"342900\" indent=\"-342900\"><a:buChar char=\"•\"/></a:pPr>" : "<a:pPr><a:buNone/></a:pPr>")
                    .append("<a:r><a:rPr lang=\"id-ID\" sz=\"").append(ukuran * 100).append(tebal ? "\" b=\"1" : "").append("\">")
                    .append(warna(fg)).append("</a:rPr><a:t>").append(xml(t)).append("</a:t></a:r></a:p>");
        return s.append("</p:txBody>").toString();
    }

    static void pptx(OutputStream o, List<Slide> slide, String bg, String fg, String aksen) throws IOException {
        try (ZipOutputStream z = new ZipOutputStream(o)) {
            StringBuilder tipe = new StringBuilder("<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">"
                    + "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>"
                    + "<Default Extension=\"xml\" ContentType=\"application/xml\"/>"
                    + "<Override PartName=\"/ppt/presentation.xml\" ContentType=\"" + CT + "presentationml.presentation.main+xml\"/>"
                    + "<Override PartName=\"/ppt/slideMasters/slideMaster1.xml\" ContentType=\"" + CT + "presentationml.slideMaster+xml\"/>"
                    + "<Override PartName=\"/ppt/slideLayouts/slideLayout1.xml\" ContentType=\"" + CT + "presentationml.slideLayout+xml\"/>"
                    + "<Override PartName=\"/ppt/theme/theme1.xml\" ContentType=\"" + CT + "theme+xml\"/>");
            StringBuilder daftar = new StringBuilder();
            List<String> relPres = new ArrayList<>(Arrays.asList("slideMaster", "slideMasters/slideMaster1.xml", "theme", "theme/theme1.xml"));
            for (int i = 0; i < slide.size(); i++) {
                Slide s = slide.get(i);
                boolean sampul = i == 0;
                int n = i + 1;
                tipe.append("<Override PartName=\"/ppt/slides/slide").append(n).append(".xml\" ContentType=\"").append(CT).append("presentationml.slide+xml\"/>");
                daftar.append("<p:sldId id=\"").append(256 + i).append("\" r:id=\"rId").append(3 + i).append("\"/>");
                relPres.add("slide");
                relPres.add("slides/slide" + n + ".xml");
                StringBuilder isiSlide = new StringBuilder("<p:sld" + NS + "><p:cSld><p:bg><p:bgPr>" + warna(bg) + "<a:effectLst/></p:bgPr></p:bg><p:spTree>" + GRUP);
                isiSlide.append(bentuk(2, 0, 0, sampul ? .35 : .15, 7.5, warna(aksen), ""));
                isiSlide.append(bentuk(3, .8, sampul ? 1.8 : .4, 11.7, sampul ? 2 : 1.1, "<a:noFill/>",
                        teks(Collections.singletonList(s.judul), sampul ? 40 : 30, true, false, fg, "ctr")));
                if (!s.poin.isEmpty()) isiSlide.append(bentuk(4, .8, sampul ? 4.1 : 1.8, 11.7, sampul ? 2.4 : 5, "<a:noFill/>",
                        teks(s.poin, 20, false, !sampul, fg, "t")));
                isi(z, "ppt/slides/slide" + n + ".xml", isiSlide.append("</p:spTree></p:cSld></p:sld>").toString());
                isi(z, "ppt/slides/_rels/slide" + n + ".xml.rels", rels("slideLayout", "../slideLayouts/slideLayout1.xml"));
            }
            isi(z, "[Content_Types].xml", tipe.append("</Types>").toString());
            isi(z, "_rels/.rels", rels("officeDocument", "ppt/presentation.xml"));
            isi(z, "ppt/presentation.xml", "<p:presentation" + NS + "><p:sldMasterIdLst><p:sldMasterId id=\"2147483648\" r:id=\"rId1\"/></p:sldMasterIdLst>"
                    + "<p:sldIdLst>" + daftar + "</p:sldIdLst><p:sldSz cx=\"12192000\" cy=\"6858000\"/><p:notesSz cx=\"6858000\" cy=\"9144000\"/></p:presentation>");
            isi(z, "ppt/_rels/presentation.xml.rels", rels(relPres.toArray(new String[0])));
            isi(z, "ppt/slideMasters/slideMaster1.xml", "<p:sldMaster" + NS + "><p:cSld><p:spTree>" + GRUP + "</p:spTree></p:cSld>"
                    + "<p:clrMap bg1=\"lt1\" tx1=\"dk1\" bg2=\"lt2\" tx2=\"dk2\" accent1=\"accent1\" accent2=\"accent2\" accent3=\"accent3\" accent4=\"accent4\" accent5=\"accent5\" accent6=\"accent6\" hlink=\"hlink\" folHlink=\"folHlink\"/>"
                    + "<p:sldLayoutIdLst><p:sldLayoutId id=\"2147483649\" r:id=\"rId1\"/></p:sldLayoutIdLst></p:sldMaster>");
            isi(z, "ppt/slideMasters/_rels/slideMaster1.xml.rels", rels("slideLayout", "../slideLayouts/slideLayout1.xml", "theme", "../theme/theme1.xml"));
            isi(z, "ppt/slideLayouts/slideLayout1.xml", "<p:sldLayout" + NS + " type=\"blank\"><p:cSld><p:spTree>" + GRUP + "</p:spTree></p:cSld></p:sldLayout>");
            isi(z, "ppt/slideLayouts/_rels/slideLayout1.xml.rels", rels("slideMaster", "../slideMasters/slideMaster1.xml"));
            isi(z, "ppt/theme/theme1.xml", tema(aksen));
        }
    }

    private static String tema(String aksen) {
        StringBuilder c = new StringBuilder();
        String[] nama = {"dk1", "lt1", "dk2", "lt2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"};
        String[] hex = {"000000", "FFFFFF", "1F2937", "F3F4F6", aksen, "EA580C", "059669", "7C3AED", "DB2777", "CA8A04", "2563EB", "7C3AED"};
        for (int i = 0; i < nama.length; i++)
            c.append("<a:").append(nama[i]).append("><a:srgbClr val=\"").append(hex[i]).append("\"/></a:").append(nama[i]).append('>');
        String huruf = "<a:latin typeface=\"Calibri\"/><a:ea typeface=\"\"/><a:cs typeface=\"\"/>";
        String isian = "<a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill>", tiga = isian + isian + isian;
        String garis = "<a:ln w=\"9525\">" + isian + "</a:ln>", efek = "<a:effectStyle><a:effectLst/></a:effectStyle>";
        return "<a:theme xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" name=\"Rixalys\"><a:themeElements>"
                + "<a:clrScheme name=\"Rixalys\">" + c + "</a:clrScheme><a:fontScheme name=\"Rixalys\"><a:majorFont>" + huruf + "</a:majorFont><a:minorFont>"
                + huruf + "</a:minorFont></a:fontScheme><a:fmtScheme name=\"Rixalys\"><a:fillStyleLst>" + tiga + "</a:fillStyleLst><a:lnStyleLst>"
                + garis + garis + garis + "</a:lnStyleLst><a:effectStyleLst>" + efek + efek + efek + "</a:effectStyleLst><a:bgFillStyleLst>"
                + tiga + "</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>";
    }

    /* Motion Photo (format Google): JPEG + segmen XMP + MP4 ditempel di akhir */
    static void motionPhoto(byte[] jpg, File mp4, long us, OutputStream o) throws IOException {
        if (jpg.length < 6 || (jpg[0] & 255) != 0xFF || (jpg[1] & 255) != 0xD8) throw new IOException("bukan JPEG");
        int off = 2;
        if ((jpg[2] & 255) == 0xFF && (jpg[3] & 255) == 0xE0) off = 4 + (((jpg[4] & 255) << 8) | (jpg[5] & 255));
        long v = mp4.length();
        String xmp = "<?xpacket begin=\"\uFEFF\" id=\"W5M0MpCehiHzreSzNTczkc9d\"?><x:xmpmeta xmlns:x=\"adobe:ns:meta/\"><rdf:RDF xmlns:rdf=\"http://www.w3.org/1999/02/22-rdf-syntax-ns#\">"
                + "<rdf:Description rdf:about=\"\" xmlns:GCamera=\"http://ns.google.com/photos/1.0/camera/\" xmlns:Container=\"http://ns.google.com/photos/1.0/container/\" xmlns:Item=\"http://ns.google.com/photos/1.0/container/item/\""
                + " GCamera:MotionPhoto=\"1\" GCamera:MotionPhotoVersion=\"1\" GCamera:MotionPhotoPresentationTimestampUs=\"" + us
                + "\" GCamera:MicroVideo=\"1\" GCamera:MicroVideoVersion=\"1\" GCamera:MicroVideoOffset=\"" + v + "\" GCamera:MicroVideoPresentationTimestampUs=\"" + us + "\">"
                + "<Container:Directory><rdf:Seq><rdf:li rdf:parseType=\"Resource\"><Container:Item Item:Mime=\"image/jpeg\" Item:Semantic=\"Primary\" Item:Length=\"0\" Item:Padding=\"0\"/></rdf:li>"
                + "<rdf:li rdf:parseType=\"Resource\"><Container:Item Item:Mime=\"video/mp4\" Item:Semantic=\"MotionPhoto\" Item:Length=\"" + v + "\" Item:Padding=\"0\"/></rdf:li></rdf:Seq></Container:Directory>"
                + "</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end=\"w\"?>";
        byte[] kepala = "http://ns.adobe.com/xap/1.0/\0".getBytes(StandardCharsets.UTF_8), badan = xmp.getBytes(StandardCharsets.UTF_8);
        int len = 2 + kepala.length + badan.length;
        o.write(jpg, 0, off);
        o.write(0xFF); o.write(0xE1); o.write(len >> 8); o.write(len & 255);
        o.write(kepala);
        o.write(badan);
        o.write(jpg, off, jpg.length - off);
        try (InputStream in = new FileInputStream(mp4)) {
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        }
    }
}
