import { BrowserRouter, Route, Routes } from "react-router-dom";

import KaraokeHome from "../structural/KaraokeHome";
import KaraokeQueue from "../pages/KaraokeQueue";
import AddSong from "../pages/AddSong";
import LiveEvent from "../pages/LiveEvent";
import SessionMasterControls from "../pages/SessionMasterControls";
import Info from "../pages/Info";
import SelectSessionPlaylist from "../pages/SelectSessionPlaylist";

export default function KaraokeRouter() {
    return <BrowserRouter>
        <Routes>
            <Route path="/" element={<KaraokeHome />}>
                <Route index element={<KaraokeQueue />} />
                <Route path="add-song" element={<AddSong />} />
                <Route path="live-event" element={<LiveEvent/>} />
                <Route path="master-controls" element={<SessionMasterControls/>} />
                <Route path="info" element={<Info/>} />
                <Route path="*" element={<KaraokeQueue />} />
            </Route>
        </Routes>
    </BrowserRouter>
}