"""Keep reviewed apparatus descriptions when rendering a subset of images."""
from copy import deepcopy


def merge_assets(previous,current):
    assets=deepcopy(previous)
    for name,render in current.items():
        if name in assets:
            reviewed={point['id']:point for point in assets[name]['hotspots']}
            hotspots=[]
            for point in render['hotspots']:
                old_point=reviewed.get(point['id'],{})
                updated={**old_point,**point}
                if 'label' in old_point:updated['label']=old_point['label']
                hotspots.append(updated)
            assets[name].update(image=render['image'],png=render['png'],hotspots=hotspots)
        else:
            assets[name]=deepcopy(render)
    return assets
