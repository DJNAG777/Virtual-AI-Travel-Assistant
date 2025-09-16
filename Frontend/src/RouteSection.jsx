import React from 'react';
import { DragDropContext, Droppable } from 'react-beautiful-dnd';
import DaySection from './DaySection';

const RouteSection = ({
    optimizedRoute,
    getTripDays,
    onRouteUpdate,
    destination,
    onEditStop
}) => {
    const handleDragEnd = (result) => {
        if (!result.destination) return;

        const { source, destination: dest } = result;
        const sourceDay = parseInt(source.droppableId.split('-')[1]);
        const destDay = parseInt(dest.droppableId.split('-')[1]);

        // Create a deep copy of the optimized route
        const newRoute = [...optimizedRoute];

        // Find the source and destination day objects
        const sourceDayObj = newRoute.find(day => day.day === sourceDay);
        const destDayObj = newRoute.find(day => day.day === destDay);

        if (!sourceDayObj || !destDayObj) return;

        // Create new arrays for the routes
        const sourceRoute = [...sourceDayObj.route];
        const destRoute = sourceDay === destDay ? sourceRoute : [...destDayObj.route];

        // Remove from source and add to destination
        const [movedItem] = sourceRoute.splice(source.index, 1);
        destRoute.splice(dest.index, 0, movedItem);

        // Update the route arrays in the day objects
        sourceDayObj.route = sourceRoute;
        if (sourceDay !== destDay) {
            destDayObj.route = destRoute;
        }

        // Update the parent component
        onRouteUpdate(newRoute);
    };

    return (
        <div className="max-w-4xl mx-auto p-4">
            <DragDropContext onDragEnd={handleDragEnd}>
                {optimizedRoute.map((dayPlan) => (
                    <Droppable
                        key={`day-${dayPlan.day}`}
                        droppableId={`day-${dayPlan.day}`}
                    >
                        {(provided) => (
                            <DaySection
                                day={dayPlan.day}
                                stops={dayPlan.route}
                                provided={provided}
                                onEditStop={onEditStop}
                                destination={destination}
                            />
                        )}
                    </Droppable>
                ))}
            </DragDropContext>
        </div>
    );
};

export default RouteSection;