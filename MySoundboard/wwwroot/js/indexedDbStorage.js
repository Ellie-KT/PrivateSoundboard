window.indexedDbStorage = (() => {
    const dbName = "MySoundboardDb";
    const storeName = "appState";
    const sectionsKey = "sections";

    function openDb(version) {
        return new Promise((resolve, reject) => {
            const request = version === undefined
                ? indexedDB.open(dbName)
                : indexedDB.open(dbName, version);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(storeName)) {
                    db.createObjectStore(storeName);
                }
            };

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async function openDbEnsuringStore() {
        let db = await openDb();

        if (db.objectStoreNames.contains(storeName)) {
            return db;
        }

        const upgradeVersion = db.version + 1;
        db.close();
        db = await openDb(upgradeVersion);
        return db;
    }

    async function loadSections() {
        const db = await openDbEnsuringStore();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, "readonly");
            const store = tx.objectStore(storeName);
            const request = store.get(sectionsKey);

            request.onsuccess = () => resolve(request.result ?? []);
            request.onerror = () => reject(request.error);
        });
    }

    async function saveSections(sections) {
        const db = await openDbEnsuringStore();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, "readwrite");
            const store = tx.objectStore(storeName);
            store.put(sections, sectionsKey);

            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
    }

    async function saveAudioFromInput(key, inputElement) {
        const file = inputElement && inputElement.files && inputElement.files[0];
        if (!file) {
            return false;
        }

        const db = await openDbEnsuringStore();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, "readwrite");
            tx.objectStore(storeName).put(file, key);

            tx.oncomplete = () => resolve(true);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
    }

    async function getAudioUrl(key) {
        const db = await openDbEnsuringStore();

        return new Promise((resolve, reject) => {
            const request = db.transaction(storeName, "readonly").objectStore(storeName).get(key);
            request.onsuccess = () => resolve(request.result ? URL.createObjectURL(request.result) : null);
            request.onerror = () => reject(request.error);
        });
    }

    async function deleteAudio(key) {
        const db = await openDbEnsuringStore();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, "readwrite");
            tx.objectStore(storeName).delete(key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    const playing = new Map();

    function stopAudio(key) {
        const entry = playing.get(key);
        if (!entry) {
            return false;
        }

        playing.delete(key);
        entry.audio.pause();
        URL.revokeObjectURL(entry.url);
        return true;
    }

    async function playAudio(key) {
        if (stopAudio(key)) {
            return true;
        }

        const url = await getAudioUrl(key);
        if (!url) {
            return false;
        }

        const audio = new Audio(url);
        playing.set(key, { audio, url });
        audio.onended = () => {
            if (playing.get(key)?.audio === audio) {
                playing.delete(key);
                URL.revokeObjectURL(url);
            }
        };
        await audio.play();
        return true;
    }

    function getAudioState(key) {
        const entry = playing.get(key);
        if (!entry) {
            return null;
        }
        const d = entry.audio.duration;
        return [entry.audio.currentTime, Number.isFinite(d) ? d : 0];
    }

    function seekAudio(key, time) {
        const entry = playing.get(key);
        if (entry) {
            entry.audio.currentTime = time;
        }
    }

    function syncRange(el, max, value) {
        if (!el) {
            return;
        }
        el.max = max;
        el.value = value;
    }

    async function addSection(section) {
        const sections = await loadSections();
        const created = { ...section, position: section.position ?? sections.length, soundsInSection: section.soundsInSection ?? [] };
        sections.push(created);
        await saveSections(sections);
        return created;
    }

    async function updateSection(section) {
        const sections = await loadSections();
        const index = sections.findIndex(s => s.id === section.id);
        if (index < 0) {
            return false;
        }

        sections[index] = { ...sections[index], ...section, soundsInSection: section.soundsInSection ?? sections[index].soundsInSection };
        await saveSections(sections);
        return true;
    }

    async function deleteSection(sectionId) {
        const sections = await loadSections();
        const section = sections.find(s => s.id === sectionId);
        if (!section) {
            return false;
        }

        for (const sound of section.soundsInSection ?? []) {
            if (sound.audioKey) {
                stopAudio(sound.audioKey);
                await deleteAudio(sound.audioKey);
            }
        }

        await saveSections(sections.filter(s => s.id !== sectionId));
        return true;
    }

    async function addSound(sectionId, sound, inputElement) {
        const sections = await loadSections();
        const section = sections.find(s => s.id === sectionId);
        if (!section) {
            return null;
        }

        section.soundsInSection ??= [];
        const created = { ...sound, sectionId, position: sound.position ?? section.soundsInSection.length };

        if (inputElement) {
            created.audioKey = created.audioKey ?? `audio-${created.id}-${Date.now()}`;
            if (!(await saveAudioFromInput(created.audioKey, inputElement))) {
                created.audioKey = sound.audioKey ?? null;
            }
        }

        section.soundsInSection.push(created);
        section.buttonCount = section.soundsInSection.length;
        await saveSections(sections);
        return created;
    }

    async function updateSound(sound, inputElement) {
        const sections = await loadSections();
        for (const section of sections) {
            const list = section.soundsInSection ?? [];
            const index = list.findIndex(s => s.id === sound.id);
            if (index < 0) {
                continue;
            }

            const updated = { ...list[index], ...sound };
            if (inputElement && inputElement.files && inputElement.files[0]) {
                updated.audioKey = updated.audioKey ?? `audio-${updated.id}-${Date.now()}`;
                stopAudio(updated.audioKey);
                await saveAudioFromInput(updated.audioKey, inputElement);
            }

            list[index] = updated;
            await saveSections(sections);
            return true;
        }

        return false;
    }

    async function deleteSound(soundId) {
        const sections = await loadSections();
        for (const section of sections) {
            const list = section.soundsInSection ?? [];
            const sound = list.find(s => s.id === soundId);
            if (!sound) {
                continue;
            }

            if (sound.audioKey) {
                stopAudio(sound.audioKey);
                await deleteAudio(sound.audioKey);
            }

            section.soundsInSection = list.filter(s => s.id !== soundId);
            section.buttonCount = section.soundsInSection.length;
            await saveSections(sections);
            return true;
        }

        return false;
    }

    return {
        addSection,
        updateSection,
        deleteSection,
        addSound,
        updateSound,
        deleteSound,
        playAudio,
        getAudioState,
        seekAudio,
        syncRange,
        loadSections,
        saveSections,
        saveAudioFromInput,
        getAudioUrl,
        deleteAudio
    };
})();
