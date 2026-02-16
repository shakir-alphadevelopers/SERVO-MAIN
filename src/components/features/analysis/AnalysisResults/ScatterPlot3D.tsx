import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text, Html } from '@react-three/drei';
import * as THREE from 'three';

interface DataPoint3D {
    x: number;
    y: number;
    z: number;
    value: number;
    label: string;
    color?: string;
}

interface ScatterPlot3DProps {
    data: DataPoint3D[];
    xLabel?: string;
    yLabel?: string;
    zLabel?: string;
    onPointClick?: (point: DataPoint3D) => void;
}

// Animated Data Point
const DataPoint = ({ point, onClick }: { point: DataPoint3D; onClick?: () => void }) => {
    const meshRef = useRef<THREE.Mesh>(null);
    const [hovered, setHovered] = React.useState(false);

    useFrame((state) => {
        if (meshRef.current) {
            // Gentle floating animation
            meshRef.current.position.y = point.y + Math.sin(state.clock.elapsedTime + point.x) * 0.1;

            // Scale on hover
            const targetScale = hovered ? 1.5 : 1;
            meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);
        }
    });

    return (
        <group>
            <mesh
                ref={meshRef}
                position={[point.x, point.y, point.z]}
                onClick={onClick}
                onPointerOver={() => setHovered(true)}
                onPointerOut={() => setHovered(false)}
            >
                <sphereGeometry args={[0.3, 32, 32]} />
                <meshStandardMaterial
                    color={point.color || '#667eea'}
                    emissive={point.color || '#667eea'}
                    emissiveIntensity={hovered ? 0.5 : 0.2}
                    metalness={0.8}
                    roughness={0.2}
                />
            </mesh>

            {hovered && (
                <Html position={[point.x, point.y + 1, point.z]}>
                    <div className="liquid-glass px-4 py-2 rounded-lg shadow-xl">
                        <p className="font-bold text-sm text-slate-900">{point.label}</p>
                        <p className="text-xs text-slate-600">Value: {point.value}</p>
                    </div>
                </Html>
            )}
        </group>
    );
};

// 3D Scatter Plot Component
export const ScatterPlot3D: React.FC<ScatterPlot3DProps> = ({
    data,
    xLabel = 'X Axis',
    yLabel = 'Y Axis',
    zLabel = 'Z Axis',
    onPointClick
}) => {
    // Normalize data to fit in view
    const normalizedData = useMemo(() => {
        const xValues = data.map(d => d.x);
        const yValues = data.map(d => d.y);
        const zValues = data.map(d => d.z);

        const xMin = Math.min(...xValues);
        const xMax = Math.max(...xValues);
        const yMin = Math.min(...yValues);
        const yMax = Math.max(...yValues);
        const zMin = Math.min(...zValues);
        const zMax = Math.max(...zValues);

        return data.map(point => ({
            ...point,
            x: ((point.x - xMin) / (xMax - xMin)) * 10 - 5,
            y: ((point.y - yMin) / (yMax - yMin)) * 10 - 5,
            z: ((point.z - zMin) / (zMax - zMin)) * 10 - 5
        }));
    }, [data]);

    return (
        <div className="w-full h-[600px] liquid-glass rounded-2xl overflow-hidden">
            <Canvas camera={{ position: [15, 15, 15], fov: 50 }}>
                {/* Lighting */}
                <ambientLight intensity={0.5} />
                <pointLight position={[10, 10, 10]} intensity={1} />
                <pointLight position={[-10, -10, -10]} intensity={0.5} />
                <spotLight position={[0, 20, 0]} angle={0.3} penumbra={1} intensity={1} />

                {/* Grid Helper */}
                <gridHelper args={[20, 20, '#667eea', '#94a3b8']} />

                {/* Axis Labels */}
                <Text position={[6, -6, 0]} fontSize={0.5} color="#667eea">
                    {xLabel}
                </Text>
                <Text position={[-6, 6, 0]} fontSize={0.5} color="#667eea" rotation={[0, 0, Math.PI / 2]}>
                    {yLabel}
                </Text>
                <Text position={[0, -6, 6]} fontSize={0.5} color="#667eea">
                    {zLabel}
                </Text>

                {/* Data Points */}
                {normalizedData.map((point, index) => (
                    <DataPoint
                        key={index}
                        point={point}
                        onClick={() => onPointClick?.(point)}
                    />
                ))}

                {/* Controls */}
                <OrbitControls
                    enableDamping
                    dampingFactor={0.05}
                    rotateSpeed={0.5}
                    zoomSpeed={0.8}
                />
            </Canvas>

            {/* Legend */}
            <div className="absolute bottom-4 left-4 liquid-glass p-4 rounded-xl">
                <p className="text-xs font-bold text-slate-700 mb-2">Controls:</p>
                <ul className="text-xs text-slate-600 space-y-1">
                    <li>🖱️ Drag to rotate</li>
                    <li>🔍 Scroll to zoom</li>
                    <li>👆 Click points for details</li>
                </ul>
            </div>
        </div>
    );
};

// Example usage with sample data
export const ScatterPlot3DExample = () => {
    const sampleData: DataPoint3D[] = Array.from({ length: 50 }, (_, i) => ({
        x: Math.random() * 100,
        y: Math.random() * 100,
        z: Math.random() * 100,
        value: Math.random() * 1000,
        label: `Point ${i + 1}`,
        color: `hsl(${Math.random() * 360}, 70%, 60%)`
    }));

    return (
        <ScatterPlot3D
            data={sampleData}
            xLabel="Age Group"
            yLabel="ROAS"
            zLabel="Spend"
            onPointClick={(point) => console.log('Clicked:', point)}
        />
    );
};
