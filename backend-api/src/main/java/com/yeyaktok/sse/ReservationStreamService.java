package com.yeyaktalk.sse;

import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class ReservationStreamService {
    private final Map<UUID, CopyOnWriteArrayList<SseEmitter>> emittersByStore = new ConcurrentHashMap<>();

    public SseEmitter subscribe(UUID storeId) {
        SseEmitter emitter = new SseEmitter(30 * 60 * 1000L);
        emittersByStore.computeIfAbsent(storeId, k -> new CopyOnWriteArrayList<>()).add(emitter);

        emitter.onCompletion(() -> remove(storeId, emitter));
        emitter.onTimeout(() -> remove(storeId, emitter));
        emitter.onError(e -> remove(storeId, emitter));

        try {
            emitter.send(SseEmitter.event().name("connected").data("ok"));
        } catch (IOException ignored) {
            remove(storeId, emitter);
        }
        return emitter;
    }

    public void publish(UUID storeId, String eventName, Object payload) {
        List<SseEmitter> list = emittersByStore.get(storeId);
        if (list == null) return;
        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event().name(eventName).data(payload));
            } catch (IOException e) {
                remove(storeId, emitter);
            }
        }
    }

    private void remove(UUID storeId, SseEmitter emitter) {
        CopyOnWriteArrayList<SseEmitter> list = emittersByStore.get(storeId);
        if (list != null) list.remove(emitter);
    }
}
