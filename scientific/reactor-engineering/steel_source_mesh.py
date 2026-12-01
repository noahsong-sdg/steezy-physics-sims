"""Prepare a local point-source mesh for the retained flat FNG surrogate."""
import math
import openmc


def refine_source_mesh(settings, geometry, half_width_cm):
    """Shrink numerical emission support; retain physical source coordinates."""
    h = half_width_cm
    if isinstance(h, bool) or not isinstance(h, (int, float)) or not math.isfinite(h) or not 0 < h <= 1:
        raise ValueError('Supply a finite source half-width above zero and at most 1 cm.')
    assignments = settings.random_ray.get('source_region_meshes', [])
    if len(assignments) != 1:
        raise ValueError('Require the original single global mesh, not an already refined input.')
    global_mesh, domains = assignments[0]
    if len(domains) != 1 or not isinstance(domains[0], openmc.Universe) or domains[0].id != geometry.root_universe.id:
        raise ValueError('Require the retained root-universe mesh assignment.')
    cells = geometry.get_all_cells()
    if set(cells) != set(geometry.root_universe.cells) or any(c.fill_type not in ('material', 'void') for c in cells.values()):
        raise ValueError('This study requires a flat material/void-cell geometry.')
    cell = cells.get(10)
    if cell is None or cell.fill is not None or not isinstance(cell.region, openmc.Intersection):
        raise ValueError('Require the mapped void cylinder in cell 10.')
    nodes = list(cell.region)
    if len(nodes) != 3 or not all(isinstance(n, openmc.Halfspace) for n in nodes):
        raise ValueError('Require one cylindrical and two planar source-cell bounds.')
    cylinder = [n for n in nodes if isinstance(n.surface, openmc.YCylinder)]
    planes = [n for n in nodes if isinstance(n.surface, openmc.YPlane)]
    if len(cylinder) != 1 or cylinder[0].side != '-' or len(planes) != 2:
        raise ValueError('Require the retained convex y-cylinder source cell.')
    bounds = cell.region.bounding_box
    if list(bounds.lower_left) != [-1.5, -13.5, -1.5] or list(bounds.upper_right) != [1.5, 0., 1.5]:
        raise ValueError('Source-cylinder bounds differ from the declared study.')
    if not settings.source or any(not isinstance(s, openmc.IndependentSource) or
            not isinstance(s.space, openmc.stats.Point) or list(s.space.xyz) != [0., 0., 0.]
            for s in settings.source):
        raise ValueError('Require retained point-source components at the origin.')
    local = openmc.RectilinearMesh(mesh_id=global_mesh.id + 1)
    local.x_grid = [-1.5, -h, h, 1.5]
    local.y_grid = [-13.5, -h, 0.]
    local.z_grid = [-1.5, -h, h, 1.5]
    settings.random_ray['source_region_meshes'] = [
        (global_mesh, [cells[key] for key in sorted(cells) if key != 10]),
        (local, [cell]),
    ]
    return dict(halfWidthCm=h, sourceCell=10, sourceMeshID=local.id,
                sourceBoxLowerCm=[-h, -h, -h], sourceBoxUpperCm=[h, 0., h],
                exactSourceVolumeCm3=4*h**3, sourceCentroidCm=[0., -h/2, 0.],
                unchangedGlobalMeshCells=sorted(key for key in cells if key != 10))
