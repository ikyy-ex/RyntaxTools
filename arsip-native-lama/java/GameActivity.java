package id.my.ryntaxtools.nativeapp;

import android.app.Activity;
import android.content.Context;
import android.graphics.*;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import java.util.*;

public class GameActivity extends Activity {
    static final String[] GAMES = {"2048", "Snake", "Kartu Memori"};
    private final Random random = new Random();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        int game = getIntent().getIntExtra("game", 0);
        setTitle(GAMES[game]);
        if (game == 2) memory();
        else setContentView(game == 0 ? new Tiles(this) : new Snake(this));
    }

    abstract class Board extends View {
        final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private float x, y;
        Board(Context c) { super(c); paint.setTextAlign(Paint.Align.CENTER); }
        abstract void swipe(int dx, int dy);
        void tap() {}
        @Override public boolean onTouchEvent(MotionEvent e) {
            if (e.getAction() == MotionEvent.ACTION_DOWN) { x = e.getX(); y = e.getY(); }
            else if (e.getAction() == MotionEvent.ACTION_UP) {
                float dx = e.getX() - x, dy = e.getY() - y;
                if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) tap();
                else if (Math.abs(dx) > Math.abs(dy)) swipe(dx > 0 ? 1 : -1, 0);
                else swipe(0, dy > 0 ? 1 : -1);
                invalidate();
            }
            return true;
        }
        void text(Canvas c, String s, float px, float py, float size, int color) {
            paint.setColor(color);
            paint.setTextSize(size);
            c.drawText(s, px, py + size / 3, paint);
        }
    }

    class Tiles extends Board {
        private int[] v = new int[16];
        private int score;
        private boolean over;
        Tiles(Context c) { super(c); spawn(); spawn(); }
        private void spawn() {
            List<Integer> free = new ArrayList<>();
            for (int i = 0; i < 16; i++) if (v[i] == 0) free.add(i);
            if (!free.isEmpty()) v[free.get(random.nextInt(free.size()))] = random.nextInt(10) == 0 ? 4 : 2;
        }
        @Override void swipe(int dx, int dy) {
            if (over) return;
            int[] next = new int[16];
            for (int line = 0; line < 4; line++) {
                int to = 0, last = 0;
                for (int k = 0; k < 4; k++) {
                    int n = v[cell(line, k, dx, dy)];
                    if (n == 0) continue;
                    if (n == last) { next[cell(line, to - 1, dx, dy)] = n * 2; score += n * 2; last = 0; }
                    else { next[cell(line, to++, dx, dy)] = n; last = n; }
                }
            }
            if (!Arrays.equals(v, next)) { v = next; spawn(); }
            over = true;
            for (int i = 0; i < 16; i++)
                if (v[i] == 0 || (i % 4 < 3 && v[i] == v[i + 1]) || (i < 12 && v[i] == v[i + 4])) over = false;
        }
        // sel ke-k dihitung dari sisi tujuan geser
        private int cell(int line, int k, int dx, int dy) {
            if (dx != 0) return line * 4 + (dx > 0 ? 3 - k : k);
            return (dy > 0 ? 3 - k : k) * 4 + line;
        }
        @Override void tap() {
            if (over) { v = new int[16]; score = 0; over = false; spawn(); spawn(); }
        }
        @Override protected void onDraw(Canvas c) {
            c.drawColor(0xFF121212);
            float s = Math.min(getWidth(), getHeight() * 0.8f) / 4;
            text(c, "Skor: " + score, getWidth() / 2f, s / 3, s / 4, Color.WHITE);
            for (int i = 0; i < 16; i++) {
                float px = i % 4 * s, py = i / 4 * s + s * 0.7f;
                paint.setColor(v[i] == 0 ? 0xFF2A2A2A : Color.HSVToColor(new float[]{Integer.numberOfTrailingZeros(v[i]) * 31f, 0.6f, 0.8f}));
                c.drawRoundRect(px + 6, py + 6, px + s - 6, py + s - 6, 16, 16, paint);
                if (v[i] > 0) text(c, "" + v[i], px + s / 2, py + s / 2, s / 3.5f, Color.WHITE);
            }
            if (over) text(c, "Selesai. Ketuk untuk ulang", getWidth() / 2f, s * 5, s / 4, Color.WHITE);
        }
    }

    class Snake extends Board {
        private final ArrayDeque<Integer> body = new ArrayDeque<>();
        private int food, dx, dy, turnX, turnY;
        private boolean over;
        private final Runnable tick = this::step;
        Snake(Context c) { super(c); reset(); }
        private void reset() {
            body.clear();
            body.add(210);
            dx = turnX = 1; dy = turnY = 0; over = false;
            place();
        }
        private void place() {
            do food = random.nextInt(400); while (body.contains(food));
        }
        private void step() {
            dx = turnX; dy = turnY;
            int x = body.peekFirst() % 20 + dx, y = body.peekFirst() / 20 + dy, head = y * 20 + x;
            boolean eat = head == food;
            if (!eat) body.pollLast();
            if (x < 0 || x > 19 || y < 0 || y > 19 || body.contains(head)) over = true;
            else {
                body.addFirst(head);
                if (eat) place();
                postDelayed(tick, 160);
            }
            invalidate();
        }
        @Override protected void onWindowVisibilityChanged(int visibility) {
            super.onWindowVisibilityChanged(visibility);
            removeCallbacks(tick);
            if (visibility == VISIBLE && !over) postDelayed(tick, 500);
        }
        @Override void swipe(int x, int y) {
            if (x != -dx || y != -dy) { turnX = x; turnY = y; }
        }
        @Override void tap() {
            if (over) { reset(); postDelayed(tick, 500); }
        }
        @Override protected void onDraw(Canvas c) {
            c.drawColor(0xFF121212);
            float s = Math.min(getWidth(), getHeight() * 0.85f) / 20;
            paint.setColor(0xFF222222);
            c.drawRect(0, 0, s * 20, s * 20, paint);
            paint.setColor(0xFF4CAF50);
            for (int p : body) c.drawRect(p % 20 * s + 1, p / 20 * s + 1, (p % 20 + 1) * s - 1, (p / 20 + 1) * s - 1, paint);
            paint.setColor(0xFFF44336);
            c.drawCircle((food % 20 + .5f) * s, (food / 20 + .5f) * s, s / 2, paint);
            text(c, "Skor: " + (body.size() - 1) + (over ? " · ketuk untuk ulang" : ""), getWidth() / 2f, s * 21.5f, s * 1.2f, Color.WHITE);
        }
    }

    private Button first;
    private int pairs, moves;
    private boolean busy;

    private void memory() {
        List<String> cards = new ArrayList<>();
        for (String s : "🍎 🍌 🍇 🍓 🍉 🥝 🍍 🥥".split(" ")) { cards.add(s); cards.add(s); }
        Collections.shuffle(cards);
        GridLayout grid = new GridLayout(this);
        grid.setColumnCount(4);
        int size = getResources().getDisplayMetrics().widthPixels / 4;
        pairs = moves = 0;
        first = null;
        for (String face : cards) {
            Button b = new Button(this);
            b.setText("?");
            b.setTextSize(28);
            b.setOnClickListener(v -> {
                if (busy || !b.getText().toString().equals("?")) return;
                b.setText(face);
                b.setTag(face);
                if (first == null) { first = b; return; }
                Button other = first;
                first = null;
                moves++;
                if (face.equals(other.getTag())) {
                    if (++pairs == 8) new android.app.AlertDialog.Builder(this).setMessage("Selesai dalam " + moves + " langkah")
                        .setPositiveButton("Main lagi", (d, w) -> memory()).show();
                } else {
                    busy = true;
                    b.postDelayed(() -> { b.setText("?"); other.setText("?"); busy = false; }, 700);
                }
            });
            grid.addView(b, new ViewGroup.LayoutParams(size, size));
        }
        setContentView(grid);
    }
}
