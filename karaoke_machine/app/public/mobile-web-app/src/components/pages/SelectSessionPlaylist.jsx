import React, { useContext, useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import { queryPlaylists } from '../../../../shared/spotifyUtils';
import HeaderBar from '../misc/HeaderBar';
import PlaylistResultsListItem from '../misc/PlaylistResultsListItem';

export default function SelectSessionPlaylist({successAction, failedAction}) {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);

    const [availablePlaylists, setAvailablePlaylists] = useState([]);
    const [initalLoad, setInitialLoadState] = useState(true);
    const [selectedPlaylistId, selectPlaylistId] = useState(undefined);

    useEffect(() => {
        queryPlaylists(server.webAuthToken).then((userPlaylists) => {
            setAvailablePlaylists(userPlaylists);
            setInitialLoadState(false);
        })
    },[]);

    const parentStyle = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'start',
        height: '80vh',
        width: '100%',
        maxWidth: 450,
        justifySelf: 'center'
    }

    const resultsContainerStyle = {
        width: '90%',
        maxWidth: 400,
        marginTop: 75,
        display: 'flex',
        flexDirection: 'column'
    }

    const buttonContainerStyle = {
        width: '100%',
        position: 'fixed',
        maxWidth: 450,
        bottom: 0,
        //background: 'rgba(6,0,28,1)',
        height: 120,
        backgroundImage: 'linear-gradient(to top, rgba(6,0,28,1) 80%, rgba(6,0,28,0))',
        alignItems: 'start'
    }

    function SvgSpinners3DotsBounce(size) {
        return (<svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"><circle cx={4} cy={12} r={3} fill="currentColor"><animate id="svgSpinners3DotsBounce0" attributeName="cy" begin="0;svgSpinners3DotsBounce1.end+0.25s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle><circle cx={12} cy={12} r={3} fill="currentColor"><animate attributeName="cy" begin="svgSpinners3DotsBounce0.begin+0.1s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle><circle cx={20} cy={12} r={3} fill="currentColor"><animate id="svgSpinners3DotsBounce1" attributeName="cy" begin="svgSpinners3DotsBounce0.begin+0.2s" calcMode="spline" dur="0.6s" keySplines=".33,.66,.66,1;.33,0,.66,.33" values="12;6;12"></animate></circle></svg>);
    }

    const submitButton = {
        width: '100%',
        background: config.primary_color,
        borderWidth: '1px',
        borderColor: selectedPlaylistId?config.secondary_color:config.primary_color,
        borderRadius: 30,
        marginTop: 20,
        marginBottom: 10
    }

    const cancelButtonStyle = {
        color: config.tertiary_color,
        background: 'none',
        border: 'none'
    }

    function handleSelect(playlistId) {
        selectPlaylistId(playlistId);
    }

    function handleSubmit() {
        server.setSessionConfigInfo({playlistId:selectedPlaylistId});
        successAction();
    }

    function handleCancel() {
        failedAction();
    }

    return <>
        <HeaderBar header={'Select Base Playlist'}/>
        <div style={parentStyle}>
            {!initalLoad?
                    availablePlaylists.length > 0?
                        <div style={resultsContainerStyle}>
                             {availablePlaylists.map((playlist) => <PlaylistResultsListItem key={playlist.id} playlistMetadata={playlist} selected={selectedPlaylistId === playlist.id} selectPlaylistAction={handleSelect}/>)}
                            <div style={{height: 120}}></div>
                        </div>
                        :<p>{'No playlists found :('}</p>
                :<div style={{...resultsContainerStyle, justifyContent: 'center'}}> {SvgSpinners3DotsBounce(36)} </div>
            }
            <div style={buttonContainerStyle}>
                <Button className="btn-primary" size="lg" style={submitButton} onClick={handleSubmit} disabled={selectedPlaylistId === undefined}>Submit</Button>
                <Button className="btn-primary" size="md" style={cancelButtonStyle} onClick={handleCancel}>Cancel</Button>
            </div>
        </div>
    </>
}