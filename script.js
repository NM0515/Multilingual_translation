const srcLang = document.getElementById("src-lang");
const tgtLang = document.getElementById("tgt-lang");
const srcText = document.getElementById("src-text");
const tgtText = document.getElementById("tgt-text");

const swapBtn = document.getElementById("swap-btn");
const translateBtn = document.getElementById("translate-btn");
const micBtn = document.getElementById("mic-btn");
const uploadBtn = document.getElementById("upload-btn");
const imageUpload = document.getElementById("image-upload");
const speakBtn = document.getElementById("speak-btn");
const copyBtn = document.getElementById("copy-btn");
const historyBtn = document.getElementById("history-btn");

const historyPanel = document.getElementById("history-panel");
const closeHistoryBtn = document.getElementById("close-history-btn");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history-btn");

// Comprehensive Language Mapping (BCP-47 used for Voice API compatibility)
const languages = {
    "ar-SA": "Arabic",
    "zh-CN": "Chinese",
    "da-DK": "Danish",
    "nl-NL": "Dutch",
    "en-GB": "English (UK)",
    "en-US": "English (US)",
    "fi-FI": "Finnish",
    "fr-FR": "French",
    "de-DE": "German",
    "el-GR": "Greek",
    "he-IL": "Hebrew",
    "hi-IN": "Hindi",
    "hu-HU": "Hungarian",
    "id-ID": "Indonesian",
    "it-IT": "Italian",
    "ja-JP": "Japanese",
    "ko-KR": "Korean",
    "no-NO": "Norwegian",
    "pl-PL": "Polish",
    "pt-BR": "Portuguese",
    "ro-RO": "Romanian",
    "ru-RU": "Russian",
    "es-ES": "Spanish",
    "sv-SE": "Swedish",
    "ta-IN": "Tamil",
    "te-IN": "Telugu",
    "th-TH": "Thai",
    "tr-TR": "Turkish",
    "uk-UA": "Ukrainian",
    "vi-VN": "Vietnamese"
};

// Populate the select dropdowns
Object.entries(languages).forEach(([code, name]) => {
    const selectedSrc = code === "en-US" ? "selected" : "";
    const selectedTgt = code === "es-ES" ? "selected" : "";

    srcLang.insertAdjacentHTML("beforeend", `<option value="${code}" ${selectedSrc}>${name}</option>`);
    tgtLang.insertAdjacentHTML("beforeend", `<option value="${code}" ${selectedTgt}>${name}</option>`);
});

// Swap language logic
swapBtn.addEventListener("click", () => {
    // Swap contents
    const tempText = srcText.value;
    srcText.value = tgtText.value;
    tgtText.value = tempText;

    // Swap dropdowns
    const tempLang = srcLang.value;
    srcLang.value = tgtLang.value;
    tgtLang.value = tempLang;
});

// Translation API Call using MyMemory (Free Tier)
translateBtn.addEventListener("click", async () => {
    let text = srcText.value.trim();
    if (!text) {
        tgtText.value = "";
        return;
    }

    // UX: Show loading state
    translateBtn.innerHTML = `<i class="ph-bold ph-spinner ph-spin"></i><span>Translating...</span>`;
    translateBtn.style.opacity = "0.8";
    tgtText.placeholder = "Translating text...";

    try {
        const response = await fetch('/translate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                text: text,
                source: srcLang.value,
                target: tgtLang.value
            })
        });

        const data = await response.json();

        if (response.ok && data.translatedText) {
            tgtText.value = data.translatedText;

            // Save to history
            saveToHistory(srcLang.value, tgtLang.value, text, data.translatedText);

            // Optionally show an indicator if it was from the local dataset vs external API
            if (data.source === 'local_dataset') {
                console.log("Translation loaded from local JSON dataset.");
            }
        } else {
            tgtText.value = data.error || "Translation Error. The service might be temporarily unavailable.";
        }
    } catch (error) {
        console.error("Translation Error:", error);
        tgtText.value = "Failed to communicate with translation API.";
    } finally {
        // Reset UX
        translateBtn.innerHTML = `<span>Translate Now</span><i class="ph-bold ph-arrow-right"></i>`;
        translateBtn.style.opacity = "1";
    }
});

// ===== VOICE RECOGNITION (Input) =====
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.continuous = false; // Stop when the user stops speaking
    recognition.interimResults = false;

    micBtn.addEventListener("click", () => {
        // Prepare Speech engine
        recognition.lang = srcLang.value;
        try {
            recognition.start();
            micBtn.classList.add("recording");
            srcText.placeholder = "Listening...";
        } catch (e) {
            console.error("Recognition already started.", e);
        }
    });

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        // Append or replace depending on current text
        srcText.value = srcText.value ? `${srcText.value} ${transcript}` : transcript;
    };

    recognition.onspeechend = () => {
        recognition.stop();
        micBtn.classList.remove("recording");
        srcText.placeholder = "Enter text or tap the microphone to speak...";
    };

    recognition.onerror = (event) => {
        console.error("Speech Recognition Error", event.error);
        micBtn.classList.remove("recording");
        srcText.placeholder = "Enter text or tap the microphone to speak...";
        if (event.error === 'not-allowed') {
            alert("Please enable microphone permissions in your browser.");
        }
    };
} else {
    // Hide mic button if browser doesn't support it
    micBtn.style.display = "none";
}

// ===== IMAGE OCR RECOGNITION =====
if (uploadBtn && imageUpload) {
    uploadBtn.addEventListener("click", () => {
        imageUpload.click();
    });

    imageUpload.addEventListener("change", async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        // Visual feedback
        uploadBtn.classList.add("extracting");
        srcText.placeholder = "Extracting text from image... please wait";
        srcText.value = ""; // Clear current text

        try {
            // Basic mapping mapping to Tesseract languages
            const tessLangMap = {
                "en-US": "eng", "en-GB": "eng",
                "es-ES": "spa",
                "fr-FR": "fra",
                "de-DE": "deu",
                "it-IT": "ita",
                "pt-BR": "por",
                "ru-RU": "rus",
                "zh-CN": "chi_sim",
                "ja-JP": "jpn",
                "ko-KR": "kor",
                "hi-IN": "hin",
                "ar-SA": "ara"
            };
            const langCode = tessLangMap[srcLang.value] || 'eng';

            const result = await Tesseract.recognize(
                file,
                langCode,
                { logger: m => console.log(m) } // Optional: View progress in console
            );

            if (result && result.data && result.data.text) {
                // Ensure there is some valid text and it's not just noise
                const extractedText = result.data.text.trim();
                if (extractedText) {
                    srcText.value = extractedText;
                } else {
                    alert("No readable text found in the image.");
                }
            }
        } catch (error) {
            console.error("OCR Error:", error);
            alert("Error extracting text from image. Please try again.");
        } finally {
            // Restore UI
            uploadBtn.classList.remove("extracting");
            srcText.placeholder = "Enter text or tap the microphone to speak...";
            imageUpload.value = ""; // Reset file input to allow uploading same file again
        }
    });
}


// ===== TEXT TO SPEECH (Output) =====
speakBtn.addEventListener("click", () => {
    const textToSpeak = tgtText.value.trim();
    if (!textToSpeak) return;

    // Check if speaking, stop it (toggle effect)
    if (speechSynthesis.speaking) {
        speechSynthesis.cancel();
        return;
    }

    const utterance = new SpeechSynthesisUtterance(textToSpeak);

    // Explicit fix for Hindi voice output
    if (tgtLang.value === "hi-IN" || tgtLang.value === "hi") {
        utterance.lang = "hi-IN";

        // Try to force select a Hindi voice if available
        const voices = speechSynthesis.getVoices();
        const hindiVoice = voices.find(v => v.lang.includes("hi") || v.lang.includes("HI"));
        if (hindiVoice) {
            utterance.voice = hindiVoice;
        }
    } else {
        utterance.lang = tgtLang.value;
    }

    // Optional: Visual feedback while speaking
    speakBtn.style.color = "var(--primary)";

    utterance.onend = () => {
        speakBtn.style.color = "var(--text-muted)";
    };

    speechSynthesis.speak(utterance);
});

// ===== CLIPBOARD COPY =====
copyBtn.addEventListener("click", () => {
    if (!tgtText.value) return;

    navigator.clipboard.writeText(tgtText.value).then(() => {
        const originalIcon = copyBtn.innerHTML;
        // Switch to checkmark temporarily
        copyBtn.innerHTML = `<i class="ph-bold ph-check" style="color: #10b981;"></i>`;
        setTimeout(() => {
            copyBtn.innerHTML = originalIcon;
        }, 2000);
    }).catch(err => {
        console.error("Copy failed", err);
    });
});

// ===== HISTORY LOGIC =====
function loadHistory() {
    const history = JSON.parse(localStorage.getItem("translationHistory") || "[]");
    historyList.innerHTML = "";

    if (history.length === 0) {
        historyList.innerHTML = "<li class='history-item' style='color: var(--text-muted); text-align: center;'>No history yet</li>";
        return;
    }

    history.slice().reverse().forEach(item => {
        const li = document.createElement("li");
        li.className = "history-item";
        li.innerHTML = `
            <div class="langs">${languages[item.src] || item.src} &rarr; ${languages[item.tgt] || item.tgt}</div>
            <div class="texts">
                <div class="src">${item.srcText}</div>
                <div class="tgt">${item.tgtText}</div>
            </div>
        `;
        historyList.appendChild(li);
    });
}

function saveToHistory(src, tgt, srcText, tgtText) {
    const history = JSON.parse(localStorage.getItem("translationHistory") || "[]");

    // Create new entry
    const entry = {
        src: src,
        tgt: tgt,
        srcText: srcText,
        tgtText: tgtText,
        timestamp: new Date().toISOString()
    };

    history.push(entry);

    // Keep only last 20
    if (history.length > 20) {
        history.shift();
    }

    localStorage.setItem("translationHistory", JSON.stringify(history));
    loadHistory(); // refresh the visual list
}

// History Panel Toggles
historyBtn.addEventListener("click", () => {
    loadHistory();
    historyPanel.classList.remove("hidden");
});

closeHistoryBtn.addEventListener("click", () => {
    historyPanel.classList.add("hidden");
});

clearHistoryBtn.addEventListener("click", () => {
    localStorage.removeItem("translationHistory");
    loadHistory();
});

// Ensure voices are loaded for Safari/Chrome quirks
speechSynthesis.onvoiceschanged = () => {
    // Just touches it to force voices load
    speechSynthesis.getVoices();
};

const bottomHistoryBtn = document.getElementById("bottom-history-btn");
const exportBtn = document.getElementById("export-btn");

if (bottomHistoryBtn) {
    bottomHistoryBtn.addEventListener("click", () => {
        loadHistory();
        historyPanel.classList.remove("hidden");
    });
}

if (exportBtn) {
    exportBtn.addEventListener("click", () => {
        const history = localStorage.getItem("translationHistory") || "[]";

        const blob = new Blob([history], { type: "application/json" });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `translation_history_${new Date().getTime()}.json`;
        document.body.appendChild(a);
        a.click();

        // Clean up
        setTimeout(() => {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }, 0);
    });
}

