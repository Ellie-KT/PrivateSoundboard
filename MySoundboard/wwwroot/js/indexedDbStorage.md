# indexedDbStorage – Dokumentation

Datenbank `MySoundboardDb`, Store `appState`. Sections liegen als Array unter dem Key `sections` (Sounds stecken in `soundsInSection`), Audiodateien als Blob unter ihrem `audioKey`.
Properties in camelCase übergeben (`id`, `name`, `color`, `position`, `buttonCount`, `iconPath`, `audioKey`, ...).

**IDs werden ausschließlich in C# vergeben** (siehe `ButtonModalView.razor`, `SectionModalView.razor`). JS übernimmt die übergebene `id` unverändert.

Aufruf aus Blazor:

| Funktion | Parameter | Rückgabe |
|---|---|---|
| `loadSections()` | – | Array aller Sections |
| `saveSections(sections)` | Array | – |
Section (mit `id`)
| `updateSection(section)` | Section mit vorhandener `id` | `bool` |
| `deleteSection(sectionId)` | int; löscht auch alle Audios der Section | `bool` |
| `addSound(sectionId, sound, inputElement?)` | Ziel-Section, Sound, optional `<InputFile>`-ElementReference | neuer Sound oder `null` |
| `updateSound(sound, inputElement?)` | Sound mit vorhandener `id`; mit Input wird Audio ersetzt | `bool` |
| `deleteSound(soundId)` | int; löscht auch das Audio | `bool` |
| `saveAudioFromInput(key, inputElement)` | Key, Element | `bool` |
| `getAudioUrl(key)` | Key | Object-URL oder `null` |
| `deleteAudio(key)` | Key | – |
| `playAudio(key)` | Key (startet bzw. stoppt bei erneutem Aufruf) | `bool` |

## Beispiele

```csharp
addSection", new { id = 1, name = "Memes",
await JS.InvokeAsync<bool>("indexedDbStorage.updateSection", new { id = section.Id, name = "Neu" });
await JS.InvokeAsync<bool>("indexedDbStorage.deleteSection", section.Id);

section.Id, new { id = 1, name = "Bell" }
await JS.InvokeAsync<bool>("indexedDbStorage.updateSound", new { id = sound.Id, name = "Glocke" }, null);
await JS.InvokeAsync<bool>("indexedDbStorage.deleteSound", sound.Id);
```
