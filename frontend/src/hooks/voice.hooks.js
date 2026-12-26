import { useCallback, useEffect, useRef, useState } from "react";

// Voice for "Ask the match". The browser does both jobs, so it needs no package and no key:
//   SpeechRecognition  turns the fan's voice into text
//   speechSynthesis    reads the answer aloud
//
//   const voice = useVoice((question) => ask(question));
//   voice.listen()      start the microphone. The function above gets the question.
//   voice.speak(text)   read a text aloud
//
// Chrome, Edge and Safari can listen. In a browser that cannot, `canListen` is false.

const Recognition = window.webkitSpeechRecognition;
const LANGUAGE = "en-IN"; // English, as it is spoken in India. It knows more Indian names.
const FIRST_WORD_MS = 8000; // the fan must start to speak in this time
const PAUSE_MS = 1800;      // he is finished when he is silent for this time

const PROBLEMS = {
    "not-allowed": "The microphone is blocked. Allow it in your browser, or type your question.",
    "service-not-allowed": "Voice is blocked in this browser. Please type your question.",
    "audio-capture": "No microphone was found. Please type your question.",
    "no-speech": "I did not hear anything. Please try again.",
    network: "Voice does not work in this browser or without internet. Please type your question.",
};

export default function useVoice(onQuestion) {
    const [isListening, setIsListening] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [heard, setHeard] = useState(""); // the words so far, while the fan speaks
    const [problem, setProblem] = useState(null);

    const session = useRef(null); // the microphone session that is open now
    const speech = useRef(null);  // the text that is being read now
    const latest = useRef(onQuestion);
    useEffect(() => {
        latest.current = onQuestion;
    });

    const stopSpeaking = useCallback(() => {
        speech.current = null;
        window.speechSynthesis?.cancel();
        setIsSpeaking(false);
    }, []);

    // Closes the microphone and forgets what it heard.
    const cancel = useCallback(() => {
        const open = session.current;
        session.current = null;
        open?.abort();
        setIsListening(false);
        setHeard("");
        setProblem(null);
        stopSpeaking();
    }, [stopSpeaking]);

    useEffect(() => cancel, [cancel]); // when the fan leaves the page

    const listen = useCallback(() => {
        cancel();
        // An iPhone reads a text aloud only after a tap. This empty text uses the tap on the microphone.
        window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));

        const mine = new Recognition();
        mine.lang = LANGUAGE;
        mine.interimResults = true; // show the words while he speaks
        let text = "";
        let failed = false;
        let timer;
        const stopAfter = (ms) => {
            clearTimeout(timer);
            timer = setTimeout(() => mine.stop(), ms);
        };

        mine.onresult = (event) => {
            if (session.current !== mine) return;
            text = Array.from(event.results, (result) => result[0].transcript).join(" ").replace(/\s+/g, " ").trim();
            setHeard(text);
            stopAfter(PAUSE_MS);
        };
        mine.onerror = (event) => {
            failed = true;
            if (session.current === mine) setProblem(PROBLEMS[event.error] ?? "Voice did not work. Please type your question.");
        };
        mine.onend = () => { // always the last event, also after an error
            clearTimeout(timer);
            if (session.current !== mine) return; // it was cancelled
            session.current = null;
            setIsListening(false);
            setHeard("");
            if (failed) return;
            if (text) latest.current(text);
            else setProblem(PROBLEMS["no-speech"]);
        };

        session.current = mine;
        setIsListening(true);
        try {
            mine.start();
            stopAfter(FIRST_WORD_MS);
        } catch {
            cancel();
            setProblem("Voice did not work. Please type your question.");
        }
    }, [cancel]);

    // The fan is finished: use what was heard.
    const finish = useCallback(() => session.current?.stop(), []);

    const speak = useCallback((text) => {
        if (!window.speechSynthesis) return;
        stopSpeaking();
        const mine = new SpeechSynthesisUtterance(forTheEar(text));
        mine.lang = LANGUAGE;
        mine.onend = mine.onerror = () => {
            if (speech.current === mine) stopSpeaking();
        };
        speech.current = mine;
        setIsSpeaking(true);
        window.speechSynthesis.speak(mine);
    }, [stopSpeaking]);

    return { canListen: Boolean(Recognition), isListening, isSpeaking, heard, problem, listen, finish, cancel, speak, stopSpeaking };
}

// "Punjab Kings (PBKS) have 58/4" -> "Punjab Kings have 58 for 4"
function forTheEar(text) {
    return text
        .replace(/\s*\([A-Z]{2,5}\)/g, "")
        .replace(/(\d+)\/(\d+)/g, "$1 for $2")
        .replace(/\bvs\b/g, "versus");
}
