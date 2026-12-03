using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;
using MySoundboard.Models;

namespace MySoundboard.Services;

public sealed class IndexedDbStorageService
{
    private readonly IJSRuntime _jsRuntime;

    public IndexedDbStorageService(IJSRuntime jsRuntime)
    {
        _jsRuntime = jsRuntime;
    }

    public async Task<List<SectionModel>> LoadSectionsAsync()
    {
        var sections = await _jsRuntime.InvokeAsync<List<SectionModel>>("indexedDbStorage.loadSections");
        sections ??= new List<SectionModel>();

        foreach (var section in sections)
        {
            section.SoundsInSection ??= new List<SoundModel>();
            foreach (var sound in section.SoundsInSection)
            {
                sound.SectionId = section.Id;
                sound.Section = section;
            }
        }

        return sections;
    }

    public async Task SaveSectionsAsync(List<SectionModel> sections)
    {
        foreach (var section in sections)
        {
            section.SoundsInSection ??= new List<SoundModel>();
            foreach (var sound in section.SoundsInSection)
            {
                sound.SectionId = section.Id;
            }
        }

        await _jsRuntime.InvokeVoidAsync("indexedDbStorage.saveSections", sections);
    }

    public async Task<bool> SaveAudioFromInputAsync(string key, ElementReference inputElement)
    {
        return await _jsRuntime.InvokeAsync<bool>("indexedDbStorage.saveAudioFromInput", key, inputElement);
    }

    public async Task<string?> GetAudioUrlAsync(string key)
    {
        return await _jsRuntime.InvokeAsync<string?>("indexedDbStorage.getAudioUrl", key);
    }

    public async Task<bool> PlayAudioAsync(string key)
    {
        return await _jsRuntime.InvokeAsync<bool>("indexedDbStorage.playAudio", key);
    }

    public async Task<double[]?> GetAudioStateAsync(string key)
    {
        return await _jsRuntime.InvokeAsync<double[]?>("indexedDbStorage.getAudioState", key);
    }

    public async Task SeekAudioAsync(string key, double time)
    {
        await _jsRuntime.InvokeVoidAsync("indexedDbStorage.seekAudio", key, time);
    }

    public async Task SyncRangeAsync(ElementReference element, double max, double value)
    {
        await _jsRuntime.InvokeVoidAsync("indexedDbStorage.syncRange", element, max, value);
    }

    public async Task DeleteAudioAsync(string key)
    {
        await _jsRuntime.InvokeVoidAsync("indexedDbStorage.deleteAudio", key);
    }

    public async Task DeleteSectionsAsync(int sectionId)
    {
        await _jsRuntime.InvokeVoidAsync("indexedDbStorage.deleteSection", sectionId);
    }
}
