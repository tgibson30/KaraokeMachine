import React, { useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Form } from 'react-bootstrap';
import { Icon } from "@iconify/react";
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import KaraokeQueueContext from '../../contexts/KaraokeQueueContext';
import { getArtistsFromMetadata, getTitleFromMetadata, getTrackIdFromMetadata, queryTracks } from '../../../../shared/spotifyUtils';
import SongSearchResultsListItem from '../misc/SongSearchResultsListItem';
import SongSelectionOverlay from '../misc/SongSelectionOverlay';
import ErrorOverlay from '../misc/ErrorOverlay';
import HeaderBar from '../misc/HeaderBar';

export default function AddSong() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [karaokeQueue] = useContext(KaraokeQueueContext);
    const navigate = useNavigate();

    const [searchResults, setSearchResults] = useState();
    const [searchResultsVisible, showSearchResults] = useState(false);
    const [clearButtonVisible, showClearButton] = useState(false);
    const searchInputRef = useRef();
    const [searchActive, setSearchActive] = useState(false);
    const [selectedSong, setSelectedSong] = useState(undefined);
    const [buttonsDisabled, disableButtons] = useState(false);
    const [suggestionLoading, setSuggestionLoading] = useState(false);
    const [surpriseMeLoading, setSurpriseMeLoading] = useState(false);
    const [suggestedSongFlag, setSuggestedSong] = useState(false);
    const [error, setError] = useState();

    const  minSearchLength = 2;
    
    const intervalId = useRef(undefined);
    const oldSearchText = useRef('');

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
        padding: 3,
        marginTop: 60
    }
    
    const titleStyle = {
        fontSize: 24,
        marginTop: 15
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
        fontColor: 'grey',
        width: 192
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

        if (searchInput.length >= minSearchLength && !intervalId.current) {
            intervalId.current = setInterval(() => runSearch(searchInputRef), 1000);
        } else if (searchInput.length < minSearchLength) {
            showSearchResults(false);
            setSearchActive(false);
            if (intervalId.current) clearInterval(intervalId.current);
            intervalId.current = undefined;
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
    }

    function runSearch() {
        const newSearchText = searchInputRef.current.value;

        if (oldSearchText.current !== newSearchText && newSearchText.length >= minSearchLength && !searchActive) {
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
            oldSearchText.current = newSearchText;
        } else {
            clearInterval(intervalId.current);
            intervalId.current = undefined;
        }
    }

    function clearSearch() {
        searchInputRef.current.value = '';
        setSearchActive(false);
        showSearchResults(false);
        if (intervalId.current) clearInterval(intervalId.current);
        intervalId.current = undefined;
        showClearButton(false);
    }

    function handleSurpriseMe() {
        setSurpriseMeLoading(true);
        disableButtons(true);
        server.requestTrackSuggestion()
        .then ((suggestedSong) => {
            if (getTrackIdFromMetadata(suggestedSong)) {
                server.sendRequest("QueueKaraokeTrack", {trackId: getTrackIdFromMetadata(suggestedSong), secret: true});
                if (config.dev_mode) console.log("Surprise song suggestion received and sent to server!", suggestedSong);
                navigate('/');
            } else {
                if (config.dev_mode) console.log("Server was unable to generate a surprise song suggestion");
                setError({header: 'Uh oh...', body: 'Unable to generate a song suggestion :('});
                setSurpriseMeLoading(false);
                disableButtons(false);
            }
        });
    }

    // prevent users from spamming the surprise me button...?
    // they can only request another surprise me song if they haven't requested one before or if their last reqeust was already played!
    // function userCanRequestSurprise() {
    //     return !karaokeQueue.some((reqItem) => (reqItem.clientId === server.clientId) && reqItem.secret && ['ready', 'requested', 'processing'].indexOf(reqItem.status) > -1);
    // }
    // } else {
    //     setError({header: 'You already have a surprise song on the queue!', body: "Just hang tight... You can reqeust another one once that song has played :)"})
    // }

    async function handleSuggestSong() {
        setSuggestionLoading(true);
        disableButtons(true);
        server.requestTrackSuggestion()
        .then ((suggestedSong) => {
            if (getTrackIdFromMetadata(suggestedSong)) {
                if (config.dev_mode) console.log("Song suggestion received!", suggestedSong);
                setSelectedSong(suggestedSong);
                setSuggestedSong(true);
            } else {
                if (config.dev_mode) console.log("Server was unable to generate a song suggestion");
                setError({header: 'Uh oh...', body: 'Unable to generate a song suggestion :('});
            }
            setSuggestionLoading(false);
            disableButtons(false);
        });
    }

    function confirmSongSelection(secret) {
        server.sendRequest("QueueKaraokeTrack", {trackId: getTrackIdFromMetadata(selectedSong), secret: secret});
        if (config.dev_mode) console.log(`Track added to queue! ${getTitleFromMetadata(selectedSong)} by ${getArtistsFromMetadata(selectedSong)} (trackId ${getTrackIdFromMetadata(selectedSong)})`);
        setSelectedSong(undefined);
        setSuggestedSong(false);
    }

    function cancelAction() {
        setSelectedSong(undefined);
        setSuggestedSong(false);
        setError();
    }

    function SvgSpinners3DotsBounce(size) {
        return (<svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"><circle cx={4} cy={12} r={3} fill="currentColor"><animate id="svgSpinners3DotsBounce0" attributeName="cy" begin="0;svgSpinners3DotsBounce1.end+0.25s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle><circle cx={12} cy={12} r={3} fill="currentColor"><animate attributeName="cy" begin="svgSpinners3DotsBounce0.begin+0.1s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle><circle cx={20} cy={12} r={3} fill="currentColor"><animate id="svgSpinners3DotsBounce1" attributeName="cy" begin="svgSpinners3DotsBounce0.begin+0.2s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle></svg>);
    }

    return <>
        <HeaderBar header={'Add Song to Queue'}/>
        <div style={parentStyle}>
            <Form  onSubmit={handleSubmit} style={formStyle}>
                <Form.Control ref={searchInputRef} placeholder="What should we sing next?" onChange={handleLiveSearch} disabled={selectedSong?true:false}></Form.Control>
                {clearButtonVisible?<div style={clearButtonContainerStyle}><Button style={clearButtonStyle} size="sm" onClick={clearSearch}><Icon style={{color: 'grey'}} icon="iconamoon:close" width="20" height="20" /></Button></div>:<></>}
            </Form>
            {searchActive?
                SvgSpinners3DotsBounce(36)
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
                            <Button className="btn-primary" size="md" style={buttonStyle} onClick={handleSuggestSong} disabled={buttonsDisabled}>{!suggestionLoading?<>Suggest a Song<Icon style={iconStyle} icon="heroicons:sparkles" width="20" height="20" /></>:SvgSpinners3DotsBounce(24)}</Button>
                            <Button className="btn-primary" size="md" style={buttonStyle} onClick={handleSurpriseMe} disabled={buttonsDisabled}>{!surpriseMeLoading?<>Surprise Me<Icon style={iconStyle} icon="bi:dice-3" width="16" height="16" /></>:SvgSpinners3DotsBounce(24)}</Button>
                        </div>
                    </div>
            }
            {selectedSong?<SongSelectionOverlay trackMetadata={selectedSong} suggestedSongFlag={suggestedSongFlag} confirmSongSelection={confirmSongSelection} cancelAction={cancelAction} />:<></>}
            {error?<ErrorOverlay header={error.header} body={error.body} close={cancelAction} />:<></>}
        </div>
    </>
}