import React, { useState } from 'react';
import { GripVertical, MapPin, Edit, ExternalLink } from 'lucide-react';
import { Draggable } from 'react-beautiful-dnd';

const DaySection = ({ day, stops, provided, onEditStop, destination }) => {
    const [expanded, setExpanded] = useState(true);

    const getGoogleMapsLink = (stops) => {
        if (!stops || stops.length === 0) return '#';

        const waypointsParam = stops
            .slice(1, -1)
            .map(stop => encodeURIComponent(`${stop.name} ${destination}`))
            .join('|');

        const origin = encodeURIComponent(`${stops[0].name} ${destination}`);
        const dest = encodeURIComponent(`${stops[stops.length - 1].name} ${destination}`);

        return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${waypointsParam ? `&waypoints=${waypointsParam}` : ''}&travelmode=walking`;
    };

    return (
        <div className="mb-6 bg-white rounded-lg shadow">
            <div className="p-4 border-b flex items-center justify-between bg-gray-50 rounded-t-lg">
                <div className="flex items-center gap-2">
                    <span className="w-8 h-8 flex items-center justify-center bg-blue-600 text-white rounded-full font-semibold">
                        {day}
                    </span>
                    <h3 className="text-lg font-semibold text-gray-900">Day {day} Itinerary</h3>
                </div>
                <button
                    onClick={() => setExpanded(!expanded)}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                    {expanded ? '▼' : '▲'}
                </button>
            </div>

            {expanded && (
                <div className="p-4" {...provided?.droppableProps} ref={provided?.innerRef}>
                    <div className="space-y-3">
                        {stops.map((stop, index) => (
                            <Draggable key={stop.id} draggableId={stop.id} index={index}>
                                {(dragProvided, snapshot) => (
                                    <div
                                        ref={dragProvided.innerRef}
                                        {...dragProvided.draggableProps}
                                        className={`
                      border rounded-lg p-4 bg-white
                      ${snapshot.isDragging ? 'shadow-lg ring-2 ring-blue-500' : 'shadow-sm'}
                      transition-shadow
                    `}
                                    >
                                        <div className="flex items-center gap-4">
                                            <div
                                                {...dragProvided.dragHandleProps}
                                                className="cursor-grab active:cursor-grabbing p-1 hover:bg-gray-100 rounded"
                                            >
                                                <GripVertical className="w-5 h-5 text-gray-400" />
                                            </div>

                                            <span className="w-8 h-8 flex items-center justify-center bg-gray-100 text-gray-700 rounded-full font-medium">
                                                {index + 1}
                                            </span>

                                            <div className="flex-1">
                                                <h4 className="font-medium text-gray-900">{stop.name}</h4>
                                                <div className="flex items-center gap-4 text-sm text-gray-600 mt-1">
                                                    <span className="flex items-center gap-1">
                                                        <MapPin className="w-4 h-4" />
                                                        {stop.location || 'Location details'}
                                                    </span>
                                                    {stop.suggestedTime && (
                                                        <span>
                                                            🕒 {stop.suggestedTime}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => onEditStop(stop)}
                                                    className="p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
                                                    title="Edit stop"
                                                >
                                                    <Edit className="w-5 h-5" />
                                                </button>
                                                <a
                                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.name} ${destination}`)}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
                                                    title="View on Google Maps"
                                                >
                                                    <ExternalLink className="w-5 h-5" />
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </Draggable>
                        ))}
                        {provided?.placeholder}
                    </div>

                    <a
                        href={getGoogleMapsLink(stops)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 flex items-center justify-center gap-2 w-full p-3 text-blue-600 border border-blue-600 rounded-lg hover:bg-blue-50 transition-colors"
                    >
                        <MapPin className="w-5 h-5" />
                        View Full Day {day} Route on Google Maps
                    </a>
                </div>
            )}
        </div>
    );
};

export default DaySection;