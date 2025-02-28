import React, { useContext, useEffect, useRef, useState } from 'react';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import KaraokeQueueContext from '../../contexts/KaraokeQueueContext';
import { Button, Card, Form } from 'react-bootstrap';
import { getArtistsFromMetadata, getTitleFromMetadata, getTrackIdFromMetadata, queryTracks } from '../../../../shared/spotifyUtils';
import { Icon } from "@iconify/react";
import SongSearchResultsListItem from '../misc/SongSearchResultsListItem';
import SongSelectionOverlay from '../misc/SongSelectionOverlay';

export default function AddSong() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);

    const  minSearchLength = 2;
    const [searchResults, setSearchResults] = useState();
    const [searchResultsVisible, showSearchResults] = useState(false);
    const [clearButtonVisible, showClearButton] = useState(false);
    const searchInputRef = useRef();
    const [searchActive, setSearchActive] = useState(false);
    const [selectedSong, setSelectedSong] = useState(undefined);

    let intervalId = 0;
    let oldSearchText = '';
    let secret = true;

    const parentStyle = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'start',
        height: '80vh',
        width: '100%'
    }
    
    const formStyle = {
        width: '90%',
        maxWidth: '400px',
        padding: 3
    }
    
    const titleStyle = {
        fontSize: 24,
        marginTop: 20
    }

    const textStyle = {
        margin: 10,
        marginTop: 20,
    }
    
    const iconStyle = {
        marginTop: -3,
        color: 'grey',
        marginLeft: 10
    }

    const buttonStyle = {
        background: '#222222',
        borderWidth: '1px',
        borderColor: 'grey',
        borderRadius: 30,
        marginLeft: 5,
        marginRight: 5,
        fontColor: 'grey'
    }

    const clearButtonContainerStyle = {
        padding: 0,
        color: 'grey',
        height: 0,
        width: '90%',
        maxWidth: '400px',
        alignSelf: 'end'
    }

    const clearButtonStyle = {
        background: 'none',
        border: 'none',
        position: 'relative',
        top: -35, right: '-55%'
    }

    const resultsContainerStyle = {
        width: '90%',
        maxWidth: 400,
        marginTop: 20,
        display: 'flex',
        flexDirection: 'column'
    }

    function handleLiveSearch() {
        const searchInput = searchInputRef.current.value;

        if (searchInput.length > 0) showClearButton(true);
        else showClearButton(false);

        if (searchInput.length >= minSearchLength && intervalId === 0) {
            intervalId = setInterval(() => runSearch(searchInputRef), 1000);
        } else if (searchInput.length < minSearchLength) {
            showSearchResults(false);
            setSearchActive(false);
            if (intervalId !== 0) clearInterval(intervalId);
            intervalId = 0;
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
    }

    function runSearch() {
        const newSearchText = searchInputRef.current.value;

        if (oldSearchText !== newSearchText && newSearchText.length >= minSearchLength && !searchActive) {
            if (config.dev_mode) console.log("Searching for tracks. Search term:", newSearchText);
            setSearchActive(true);
            queryTracks(newSearchText, server.webAuthToken)
            .then((results) => {
                if (searchInputRef.current.value.length > 0) { // handles the case where the user hits the clear button before fetch completes
                    setSearchResults(results);
                    showSearchResults(true);
                    setSearchActive(false);
                }
            })
            oldSearchText = newSearchText;
        } else {
            clearInterval(intervalId);
            intervalId = 0;
        }
    }

    function clearSearch() {
        searchInputRef.current.value = '';
        setSearchActive(false);
        showSearchResults(false);
        if (intervalId !== 0) clearInterval(intervalId);
        intervalId = 0;
        showClearButton(false);
    }

    function handleSurpriseMe() {

    }

    function handleSuggestSong() {

    }

    function confirmSongSelection() {
        server.sendRequest("QueueKaraokeTrack", {trackId: getTrackIdFromMetadata(selectedSong), secret: secret});
        if (config.dev_mode) console.log(`Track added to queue! ${getTitleFromMetadata(selectedSong)} by ${getArtistsFromMetadata(selectedSong)} (trackId ${getTrackIdFromMetadata(selectedSong)})`);
        setSelectedSong(undefined);
    }

    function cancelSongSelection() {
        setSelectedSong(undefined);
    }

    function SvgSpinners3DotsBounce() {
        return (<svg xmlns="http://www.w3.org/2000/svg" width={36} height={36} viewBox="0 0 24 24"><circle cx={4} cy={12} r={3} fill="currentColor"><animate id="svgSpinners3DotsBounce0" attributeName="cy" begin="0;svgSpinners3DotsBounce1.end+0.25s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle><circle cx={12} cy={12} r={3} fill="currentColor"><animate attributeName="cy" begin="svgSpinners3DotsBounce0.begin+0.1s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle><circle cx={20} cy={12} r={3} fill="currentColor"><animate id="svgSpinners3DotsBounce1" attributeName="cy" begin="svgSpinners3DotsBounce0.begin+0.2s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle></svg>);
    }

    return <>
        <h1 style={titleStyle}>Add Song to Queue</h1>
        <div style={parentStyle}>
            <Form  onSubmit={handleSubmit} style={formStyle}>
                <Form.Control ref={searchInputRef} placeholder="What should we sing next?" onChange={handleLiveSearch} disabled={selectedSong?true:false}></Form.Control>
                {clearButtonVisible?<div style={clearButtonContainerStyle}><Button style={clearButtonStyle} size="sm" onClick={clearSearch}><Icon style={{color: 'grey'}} icon="iconamoon:close" width="20" height="20" /></Button></div>:<></>}
            </Form>
            {searchActive?
                SvgSpinners3DotsBounce()
                :searchResultsVisible?
                    searchResults.length > 0?
                        <div style={resultsContainerStyle}>
                            {searchResults.map((result) => <SongSearchResultsListItem key={result.id} trackMetadata={result} selectSong={setSelectedSong}/>)}
                            <div style={{height: 60}}></div>
                        </div>
                        :<p>No results found</p>
                    :<div>
                        <p style={textStyle}>Need help thinking of something?</p>
                        <div style={{display: 'flex', flexDirection: 'row', justifyContent:'center'}}>
                            <Button className="btn-primary" size="md" style={buttonStyle} onClick={handleSuggestSong}>Suggest a Song<Icon style={iconStyle} icon="heroicons:sparkles" width="20" height="20" /></Button>
                            <Button className="btn-primary" size="md" style={buttonStyle} onClick={handleSurpriseMe}>Surprise Me<Icon style={iconStyle} icon="bi:dice-3" width="16" height="16" /></Button>
                        </div>
                    </div>
            }
            {selectedSong?<SongSelectionOverlay trackMetadata={selectedSong} confirmSongSelection={confirmSongSelection} cancelSongSelection={cancelSongSelection} />:<></>}
        </div>
    </>
}