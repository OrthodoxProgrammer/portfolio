function colorMeetingMap(map) {
  const palette = {
    'background-color': { background: '#252b2a' },
    'fill-color': {
      water: '#233e4a', landuse_residential: '#2c302f', landcover_wood: '#2b3931',
      landuse_park: '#324139', building: '#333a36',
    },
    'fill-outline-color': { building: '#404943' },
    'line-color': {
      waterway: '#28434d', highway_path: '#3b4440', highway_minor: '#47524b',
      highway_major_casing: '#3b443e', highway_major_inner: '#626d62', highway_major_subtle: '#626d62',
      highway_motorway_casing: '#4b544d', highway_motorway_inner: '#758070', highway_motorway_subtle: '#758070',
    },
  };
  for (const [property, colors] of Object.entries(palette)) {
    for (const [layer, color] of Object.entries(colors)) {
      if (map.getLayer(layer)) map.setPaintProperty(layer, property, color);
    }
  }
  for (const { id, type } of map.getStyle().layers) {
    if (type === 'symbol') map.setLayoutProperty(id, 'visibility', 'none');
  }
}

function setupMeetingMap(section, reduceMotion) {
  const container = section.querySelector('.trip-meetings__map-canvas');
  const status = section.querySelector('.trip-meetings__map-status');
  const pins = new Map();
  let map;
  let focusedPlace;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function showOverview(duration) {
    const scale = container.clientWidth / 375;
    map.fitBounds([[48.90, 55.69], [49.34, 55.92]], {
      duration,
      padding: { top: 78 * scale, bottom: 400 * scale, left: 16 * scale, right: 16 * scale },
    });
  }

  function show() {
    if (map) {
      map.resize();
      return;
    }
    showStatus('Загружаем карту…');
    try {
      map = new maplibregl.Map({
        container,
        style: 'https://tiles.openfreemap.org/styles/dark',
        center: [49.115, 55.807],
        zoom: 10,
        minZoom: 5,
        maxZoom: 18,
        renderWorldCopies: false,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        locale: { 'Map.Title': 'Карта Казани' },
        canvasContextAttributes: { preserveDrawingBuffer: true },
      });
      map.touchZoomRotate.disableRotation();
      map.once('style.load', () => colorMeetingMap(map));
      showOverview(0);
      map.on('error', () => {
        if (!status.hidden) showStatus('Не удалось загрузить карту');
      });
      map.once('load', () => showStatus(''));
    } catch (error) {
      showStatus('Не удалось открыть карту');
      console.warn('Карта Казани', error);
    }
  }

  function focusPin(place) {
    focusedPlace = place;
    const scale = container.clientWidth / 375;
    map.flyTo({
      center: pins.get(place).getLngLat(),
      zoom: 14.6,
      duration: reduceMotion.matches ? 0 : 780,
      padding: { top: 0, bottom: 220 * scale, left: 0, right: 0 },
    });
  }

  function pin(place, number, address, coordinates) {
    if (!map) return;
    let marker = pins.get(place);
    if (!marker) {
      const pin = document.createElement('div');
      pin.className = 'trip-meetings__pin';
      const dot = document.createElement('span');
      dot.className = 'trip-meetings__marker';
      dot.textContent = number;
      const label = document.createElement('span');
      label.className = 'trip-meetings__map-address';
      pin.append(dot, label);
      marker = new maplibregl.Marker({ element: pin, anchor: 'center' });
      pins.set(place, marker);
    }
    marker.getElement().querySelector('.trip-meetings__map-address').textContent = address;
    marker.setLngLat(coordinates).addTo(map);
    focusPin(place);
  }

  return {
    show,
    pin,
    addMarker(element, coordinates, offset) {
      if (!map) return null;
      return new maplibregl.Marker({ element, anchor: 'center', offset }).setLngLat(coordinates).addTo(map);
    },
    fitResults(coordinates) {
      if (!map) return;
      const bounds = new maplibregl.LngLatBounds();
      coordinates.forEach(point => bounds.extend(point));
      const scale = container.clientWidth / 375;
      map.fitBounds(bounds, {
        duration: 0,
        maxZoom: 14.3,
        padding: { top: 150 * scale, bottom: 380 * scale, left: 72 * scale, right: 72 * scale },
      });
    },
    numberPin(place, number) {
      const marker = pins.get(place);
      if (marker) marker.getElement().querySelector('.trip-meetings__marker').textContent = number;
    },
    removePin(place) {
      const marker = pins.get(place);
      if (!marker) return;
      marker.remove();
      pins.delete(place);
      if (!pins.size) {
        focusedPlace = undefined;
        showOverview(reduceMotion.matches ? 0 : 560);
      } else if (focusedPlace === place) {
        focusPin(pins.keys().next().value);
      }
    },
    copyTo(flow, selector = '.trip-meetings') {
      const canvas = flow.querySelector(`${selector} .maplibregl-canvas`);
      if (map && canvas?.width && canvas.height) canvas.getContext('2d').drawImage(map.getCanvas(), 0, 0);
    },
  };
}
